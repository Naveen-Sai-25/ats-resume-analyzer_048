import type {
  AchievementAnalysisResult,
  GrammarAnalysisResult,
  KeywordAnalysisResult,
  RewriteSuggestion,
  SectionDetectionResult,
} from '../../../shared/types.js';
import { getSectionContent } from './sectionDetector.js';

export type ActiveAiProvider = 'gemini' | 'openai' | 'deterministic';

export function getConfiguredAiProvider(): ActiveAiProvider {
  const explicit = (process.env.AI_PROVIDER || '').toLowerCase().trim();
  if (explicit === 'gemini' && process.env.GEMINI_API_KEY) return 'gemini';
  if (explicit === 'openai' && process.env.OPENAI_API_KEY) return 'openai';
  if (!explicit || explicit === 'auto') {
    if (process.env.GEMINI_API_KEY) return 'gemini';
    if (process.env.OPENAI_API_KEY) return 'openai';
  }
  return 'deterministic';
}

function buildDeterministicSuggestions(
  sections: SectionDetectionResult,
  achievements: AchievementAnalysisResult,
  grammar: GrammarAnalysisResult,
  keywordAnalysis?: KeywordAnalysisResult | null
): RewriteSuggestion[] {
  const suggestions: RewriteSuggestion[] = [];
  let idx = 1;

  // 1. Summary rewrite suggestion if generic or missing structure
  const summaryText = getSectionContent(sections, 'summary');
  if (summaryText) {
    const firstSentence = summaryText.split(/(?<=[.!?])\s+/)[0]?.trim() || summaryText.slice(0, 220);
    const hasGeneric = grammar.genericPhrasesFound.length > 0;
    const tooShort = summaryText.split(/\s+/).length < 22;
    const startsWithFirstPerson = /^(i am|i'm|my name is)\b/i.test(firstSentence);

    if (hasGeneric || tooShort || startsWithFirstPerson) {
      let revised = firstSentence
        .replace(/^(i am|i'm)\s+(a\s+)?/i, '')
        .replace(/\b(seeking a challenging position|hardworking individual|fast learner|passionate and dedicated|team player)\b/gi, '[replace with your specific technical focus or domain]')
        .replace(/\s{2,}/g, ' ')
        .trim();
      if (revised && revised[0]) {
        revised = revised[0].toUpperCase() + revised.slice(1);
      }

      suggestions.push({
        id: `sug-${idx++}`,
        section: 'Professional Summary',
        originalText: firstSentence.slice(0, 260),
        problemIdentified: startsWithFirstPerson
          ? 'Summary uses first-person phrasing ("I am").'
          : hasGeneric
            ? `Summary contains generic phrasing (${grammar.genericPhrasesFound.slice(0, 2).join(', ')}) that adds limited factual signal.`
            : 'Summary is very brief and may omit technical focus and key strengths.',
        suggestedRevisedText:
          revised +
          (tooShort
            ? ' [Optionally add 1 sentence naming your top tools/languages already listed in your Skills section and the type of role you target.]'
            : ''),
        reasonForImprovement:
          'Removing first-person pronouns and clichés makes the summary tighter and emphasizes verifiable skills from your existing resume without inventing new claims.',
        source: 'rule_based',
      });
    }
  }

  // 2. Weak action verb bullet rewrites (Experience / Internships / Projects)
  const weakVerbReplacements: { pattern: RegExp; replacement: string; verbNote: string }[] = [
    {
      pattern: /^responsible for\s+(developing|building|designing|testing|managing|implementing|maintaining)\b/i,
      replacement: '$1',
      verbNote: 'Start directly with the strong action verb.',
    },
    {
      pattern: /^responsible for\s+/i,
      replacement: 'Managed and delivered ',
      verbNote: 'Replace passive "Responsible for" with an active ownership verb.',
    },
    {
      pattern: /^worked on\s+/i,
      replacement: 'Developed ',
      verbNote: 'Replace vague "Worked on" with a concrete action verb describing your contribution.',
    },
    {
      pattern: /^helped with\s+/i,
      replacement: 'Contributed to ',
      verbNote: 'Clarify your actual contribution instead of using "Helped with".',
    },
    {
      pattern: /^assisted in\s+/i,
      replacement: 'Supported ',
      verbNote: 'Tighten phrasing while keeping your actual supporting role accurate.',
    },
  ];

  for (const bullet of achievements.examples) {
    if (suggestions.length >= 6) break;
    for (const rule of weakVerbReplacements) {
      if (rule.pattern.test(bullet.text)) {
        const replaced = bullet.text.replace(rule.pattern, rule.replacement).trim();
        const capitalized = replaced.charAt(0).toUpperCase() + replaced.slice(1);
        suggestions.push({
          id: `sug-${idx++}`,
          section: bullet.section,
          originalText: bullet.text,
          problemIdentified: `Bullet begins with a weak or passive phrase rather than a clear action verb.`,
          suggestedRevisedText: bullet.hasMetric
            ? capitalized
            : `${capitalized} [If verifiable from your work, add a real metric such as time saved, throughput, test count, or users served.]`,
          reasonForImprovement: `${rule.verbNote} Preserves your exact original facts while improving scanability.`,
          source: 'rule_based',
        });
        break;
      }
    }
  }

  // 3. Unquantified project/experience bullet suggestion (strictly no fabricated numbers!)
  const unquantified = achievements.examples.filter(
    (e) => !e.hasMetric && !suggestions.some((s) => s.originalText === e.text)
  );
  if (unquantified.length > 0 && suggestions.length < 7) {
    const sample = unquantified[0];
    suggestions.push({
      id: `sug-${idx++}`,
      section: sample.section,
      originalText: sample.text,
      problemIdentified: 'Describes activity without stating a measurable outcome, scope, or technical result.',
      suggestedRevisedText: `${sample.text.replace(/\.$/, '')} — resulting in [add your real measured outcome, e.g., latency, error reduction, dataset size, or modules completed].`,
      reasonForImprovement:
        'Measurable outcomes help recruiters evaluate impact. Only insert numbers you actually measured or can verify.',
      source: 'rule_based',
    });
  }

  // 4. Skills section categorization suggestion
  const skillsText = getSectionContent(sections, 'skills');
  if (skillsText && !/:/.test(skillsText) && skillsText.split(/[,|\n]/).length >= 6) {
    suggestions.push({
      id: `sug-${idx++}`,
      section: 'Technical Skills',
      originalText: skillsText.slice(0, 240),
      problemIdentified: 'Skills appear as a flat ungrouped list, making scanning slower for recruiters.',
      suggestedRevisedText:
        'Group your EXISTING listed skills into clear categories (e.g., Languages: ... | Frameworks/Libraries: ... | Tools & Platforms: ... | Databases: ... | Protocols/Hardware: ...).',
      reasonForImprovement:
        'Categorized skill groups improve readability for both ATS keyword extraction and human reviewers without adding unsupported skills.',
      source: 'rule_based',
    });
  }

  // 5. Grammar / spelling quick fix suggestion
  const spellingIssues = grammar.issues.filter((g) => g.type === 'spelling' || g.type === 'capitalization');
  if (spellingIssues.length > 0) {
    const top = spellingIssues.slice(0, 3);
    suggestions.push({
      id: `sug-${idx++}`,
      section: 'Grammar & Consistency',
      originalText: top.map((t) => `"${t.snippet}"`).join(', '),
      problemIdentified: `Detected ${spellingIssues.length} spelling or technical capitalization issue(s).`,
      suggestedRevisedText: top.map((t) => `"${t.suggestion}"`).join(', '),
      reasonForImprovement:
        'Exact, properly capitalized spelling ensures ATS keyword matchers recognize your real skills accurately.',
      source: 'rule_based',
    });
  }

  // 6. JD alignment truthful tip (when JD is provided and keywords are missing/partial)
  if (keywordAnalysis && (keywordAnalysis.partial.length > 0 || keywordAnalysis.missing.length > 0)) {
    const partialItems = keywordAnalysis.partial.slice(0, 3);
    const missingReq = keywordAnalysis.missing.filter((k) => k.importance === 'required').slice(0, 3);
    if (partialItems.length > 0) {
      suggestions.push({
        id: `sug-${idx++}`,
        section: 'Job Description Alignment',
        originalText: partialItems.map((p) => `${p.matchedTerm ?? 'Related term'} (related to ${p.keyword})`).join('; '),
        problemIdentified: 'Resume uses adjacent technologies or terminology instead of the exact JD terms.',
        suggestedRevisedText: `Where truthful to your actual work, clarify your exact experience with: ${partialItems.map((p) => p.keyword).join(', ')}. Keep existing factual descriptions intact.`,
        reasonForImprovement:
          'Helps ATS systems connect your genuine experience to the employer’s terminology without exaggerating or fabricating skills.',
        source: 'rule_based',
      });
    } else if (missingReq.length > 0) {
      suggestions.push({
        id: `sug-${idx++}`,
        section: 'Job Description Alignment',
        originalText: 'Required JD keywords not detected in current resume text.',
        problemIdentified: `Missing required terms: ${missingReq.map((m) => m.keyword).join(', ')}.`,
        suggestedRevisedText: `Review whether you have real experience with ${missingReq.map((m) => m.keyword).join(', ')}. Only add them in Skills/Projects if you genuinely used them; otherwise treat them as skill-building areas before applying.`,
        reasonForImprovement:
          'Truthful alignment protects interview credibility while closing genuine wording gaps.',
        source: 'rule_based',
      });
    }
  }

  return suggestions;
}

const ANTI_FABRICATION_SYSTEM_PROMPT = `You are an expert, ethical ATS resume reviewer.
STRICT RULES:
1. Analyze ONLY the factual content provided in the resume text.
2. NEVER fabricate, invent, or hallucinate skills, certifications, internships, job titles, companies, project outcomes, numbers, percentages, or dates.
3. When suggesting metrics, use bracketed placeholders like [your actual measured result] instead of fake numbers.
4. Return ONLY a valid JSON array of up to 5 objects, each with exact keys:
   "section", "originalText", "problemIdentified", "suggestedRevisedText", "reasonForImprovement".
5. Quote "originalText" verbatim from the resume text.`;

function safeParseSuggestionsJson(raw: string): RewriteSuggestion[] | null {
  try {
    const trimmed = raw.trim().replace(/^```json\s*/i, '').replace(/^```\s*/i, '').replace(/```$/, '').trim();
    const parsed = JSON.parse(trimmed);
    if (!Array.isArray(parsed)) return null;
    const valid: RewriteSuggestion[] = [];
    parsed.forEach((item, idx) => {
      if (
        item &&
        typeof item.originalText === 'string' &&
        typeof item.problemIdentified === 'string' &&
        typeof item.suggestedRevisedText === 'string' &&
        typeof item.reasonForImprovement === 'string'
      ) {
        valid.push({
          id: `ai-sug-${idx + 1}`,
          section: typeof item.section === 'string' ? item.section : 'Resume Content',
          originalText: item.originalText.slice(0, 320),
          problemIdentified: item.problemIdentified.slice(0, 320),
          suggestedRevisedText: item.suggestedRevisedText.slice(0, 500),
          reasonForImprovement: item.reasonForImprovement.slice(0, 320),
          source: 'ai_enhanced',
        });
      }
    });
    return valid.length > 0 ? valid : null;
  } catch {
    return null;
  }
}

async function callGemini(resumeText: string, jdText?: string | null): Promise<RewriteSuggestion[] | null> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;
  const model = process.env.GEMINI_MODEL || 'gemini-2.0-flash';
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const prompt = [
    ANTI_FABRICATION_SYSTEM_PROMPT,
    '',
    'RESUME TEXT (truncated to 7000 chars):',
    resumeText.slice(0, 7000),
    jdText ? `\nTARGET JOB DESCRIPTION (truncated to 2500 chars):\n${jdText.slice(0, 2500)}` : '',
  ].join('\n');

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000);
    const resp = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { temperature: 0.2, responseMimeType: 'application/json' },
      }),
    });
    clearTimeout(timer);
    if (!resp.ok) return null;
    const data = (await resp.json()) as {
      candidates?: { content?: { parts?: { text?: string }[] } }[];
    };
    const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) return null;
    return safeParseSuggestionsJson(text);
  } catch {
    return null;
  }
}

async function callOpenAI(resumeText: string, jdText?: string | null): Promise<RewriteSuggestion[] | null> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) return null;
  const model = process.env.OPENAI_MODEL || 'gpt-4o-mini';

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000);
    const resp = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      signal: controller.signal,
      body: JSON.stringify({
        model,
        temperature: 0.2,
        messages: [
          { role: 'system', content: ANTI_FABRICATION_SYSTEM_PROMPT },
          {
            role: 'user',
            content:
              `RESUME TEXT:\n${resumeText.slice(0, 7000)}` +
              (jdText ? `\n\nJOB DESCRIPTION:\n${jdText.slice(0, 2500)}` : ''),
          },
        ],
      }),
    });
    clearTimeout(timer);
    if (!resp.ok) return null;
    const data = (await resp.json()) as {
      choices?: { message?: { content?: string } }[];
    };
    const text = data.choices?.[0]?.message?.content;
    if (!text) return null;
    return safeParseSuggestionsJson(text);
  } catch {
    return null;
  }
}

export async function generateImprovementSuggestions(params: {
  resumeText: string;
  sections: SectionDetectionResult;
  achievements: AchievementAnalysisResult;
  grammar: GrammarAnalysisResult;
  keywordAnalysis?: KeywordAnalysisResult | null;
  jdText?: string | null;
}): Promise<{ suggestions: RewriteSuggestion[]; aiMode: ActiveAiProvider }> {
  const provider = getConfiguredAiProvider();
  const baseSuggestions = buildDeterministicSuggestions(
    params.sections,
    params.achievements,
    params.grammar,
    params.keywordAnalysis
  );

  if (provider === 'gemini') {
    const aiSuggestions = await callGemini(params.resumeText, params.jdText);
    if (aiSuggestions && aiSuggestions.length > 0) {
      return {
        suggestions: [...aiSuggestions, ...baseSuggestions].slice(0, 8),
        aiMode: 'gemini',
      };
    }
  } else if (provider === 'openai') {
    const aiSuggestions = await callOpenAI(params.resumeText, params.jdText);
    if (aiSuggestions && aiSuggestions.length > 0) {
      return {
        suggestions: [...aiSuggestions, ...baseSuggestions].slice(0, 8),
        aiMode: 'openai',
      };
    }
  }

  return { suggestions: baseSuggestions, aiMode: 'deterministic' };
}

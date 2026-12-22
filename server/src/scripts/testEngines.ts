import assert from 'node:assert/strict';
import { runGeneralAtsEvaluation } from '../engines/generalAtsEngine.js';
import { runJobMatchEvaluation } from '../engines/jobMatchEngine.js';
import type { ParsedResume } from '../parsers/resumeParser.js';

const sampleResumeText = `Aarav Sharma
Bengaluru, Karnataka | aarav.sharma@example.com | +91 9876543210
linkedin.com/in/aarav-sharma | github.com/aaravsharma

Professional Summary
Final-year Computer Science undergraduate specializing in full-stack web engineering with React, TypeScript, Node.js, and PostgreSQL. Built and deployed three production-grade academic applications focused on reliable APIs and clean user interfaces.

Technical Skills
Languages: TypeScript, JavaScript, Python, SQL, C++
Frameworks: React, Node.js, Express.js, Tailwind CSS, FastAPI
Databases: PostgreSQL, MongoDB, Redis
Tools & Cloud: Git, Docker, AWS, Linux, Postman

Education
Bachelor of Technology (B.Tech) in Computer Science and Engineering
National Institute of Technology, Surathkal | 2022 - 2026 | CGPA: 8.7/10

Projects
Distributed Task Scheduler | TypeScript, React, Node.js, PostgreSQL, Docker
• Built a fault-tolerant job scheduler handling 12,000 tasks per hour with REST APIs and retry queues.
• Reduced API p95 latency by 38% by adding Redis caching and indexed PostgreSQL queries.
• Implemented unit testing with Jest achieving 84% code coverage.

Smart Campus IoT Telemetry | Python, ESP32, MQTT, React
• Worked on an ESP32 sensor pipeline streaming environmental telemetry over MQTT to a FastAPI backend.
• Designed responsive dashboards visualizing live sensor metrics for 4 campus buildings.

Certifications
AWS Certified Cloud Practitioner | Amazon Web Services | 2025

Achievements
• Finalist among 150 teams at Smart India Hackathon 2024.
• Solved 450+ algorithmic problems on LeetCode.
`;

const parsed: ParsedResume = {
  text: sampleResumeText,
  normalizedLines: sampleResumeText.split('\n').map((l) => l.trim()).filter(Boolean),
  rawHtml: null,
  metrics: {
    fileName: 'Aarav_Sharma_Resume.pdf',
    fileType: 'pdf',
    fileSizeBytes: 124500,
    pageCount: 1,
    characterCount: sampleResumeText.length,
    wordCount: sampleResumeText.split(/\s+/).length,
    lineCount: sampleResumeText.split('\n').filter(Boolean).length,
    avgWordsPerLine: 8.2,
    alphaNumericRatio: 0.78,
    hasTables: false,
    hasMultipleColumnsLikely: false,
    hasEmbeddedImagesLikely: false,
    hasBulletPoints: true,
    bulletStylesUsed: ['round_bullet'],
    fontMetadata: ['Inter-Regular', 'Inter-Bold'],
    extractionQuality: 'high',
    extractionWarnings: [],
  },
};

async function main() {
  const { result: general } = await runGeneralAtsEvaluation(parsed);
  console.log('General ATS Score:', general.score, '/ 100 (Raw:', general.rawPoints, ')');
  console.log('Fresher profile detected:', general.isFresherProfile);
  const sumGeneralMax = general.categories.reduce((s, c) => s + c.maxPoints, 0);
  assert.equal(sumGeneralMax, 100, `General max points must be 100, got ${sumGeneralMax}`);
  assert.ok(general.score >= 60 && general.score <= 100, `Unexpected general score: ${general.score}`);
  assert.ok(general.suggestions.length >= 1, 'Expected at least 1 deterministic rewrite suggestion');

  const { result: jdMatch } = await runJobMatchEvaluation(parsed, {
    jobTitle: 'Full-Stack Software Engineer',
    companyName: 'Acme Tech',
    description:
      'We are looking for a Full-Stack Software Engineer to build scalable web applications using React, TypeScript, Node.js, PostgreSQL, and Kubernetes. Responsibilities include developing REST APIs, writing unit tests, debugging issues, collaborating with product teams, and maintaining technical documentation.',
    requiredSkills: 'React, TypeScript, Node.js, PostgreSQL, REST API, Docker',
    preferredSkills: 'Kubernetes, Redis, AWS, GraphQL',
    qualifications: 'B.Tech or Bachelor degree in Computer Science or related field.',
  });
  console.log('Job Match Score:', jdMatch.score, '/ 100 (Raw:', jdMatch.rawPoints, '/', jdMatch.rawMaxPoints, ')');
  console.log('Matched keywords:', jdMatch.keywordAnalysis.matched.map((k) => k.keyword).join(', '));
  console.log('Partial keywords:', jdMatch.keywordAnalysis.partial.map((k) => k.keyword).join(', '));
  console.log('Missing keywords:', jdMatch.keywordAnalysis.missing.map((k) => k.keyword).join(', '));

  assert.equal(jdMatch.rawMaxPoints, 95);
  assert.ok(jdMatch.score >= 50 && jdMatch.score <= 100);
  assert.ok(jdMatch.keywordAnalysis.matched.some((k) => k.keyword === 'React'));
  assert.ok(jdMatch.keywordAnalysis.missing.some((k) => k.keyword === 'GraphQL'));
  assert.ok(jdMatch.skillsComparison.length >= 5);

  console.log('ALL ENGINE ASSERTIONS PASSED');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

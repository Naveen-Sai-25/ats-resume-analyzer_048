import type { KeywordAnalysisResult, KeywordMatchItem, MatchStatus } from '../../../shared/types.js';

export type SkillCategory = KeywordMatchItem['category'];

export interface TaxonomyEntry {
  canonical: string;
  category: SkillCategory;
  aliases: string[]; // lowercase exact match tokens or phrases
}

export const TECH_TAXONOMY: TaxonomyEntry[] = [
  // Programming Languages
  { canonical: 'C', category: 'programming', aliases: ['c programming', 'ansi c', 'embedded c'] },
  { canonical: 'C++', category: 'programming', aliases: ['c++', 'cpp', 'c/c++'] },
  { canonical: 'Python', category: 'programming', aliases: ['python', 'python3'] },
  { canonical: 'Java', category: 'programming', aliases: ['java', 'core java', 'java se', 'java ee'] },
  { canonical: 'JavaScript', category: 'programming', aliases: ['javascript', 'js', 'es6', 'ecmascript'] },
  { canonical: 'TypeScript', category: 'programming', aliases: ['typescript', 'ts'] },
  { canonical: 'Go', category: 'programming', aliases: ['golang'] },
  { canonical: 'Rust', category: 'programming', aliases: ['rust'] },
  { canonical: 'C#', category: 'programming', aliases: ['c#', 'csharp', 'dotnet'] },
  { canonical: 'SQL', category: 'programming', aliases: ['sql', 'pl/sql', 't-sql'] },
  { canonical: 'Kotlin', category: 'programming', aliases: ['kotlin'] },
  { canonical: 'Swift', category: 'programming', aliases: ['swift'] },
  { canonical: 'PHP', category: 'programming', aliases: ['php'] },
  { canonical: 'Ruby', category: 'programming', aliases: ['ruby'] },
  { canonical: 'R', category: 'programming', aliases: ['r programming', 'rstudio'] },
  { canonical: 'MATLAB', category: 'programming', aliases: ['matlab', 'simulink'] },
  { canonical: 'Verilog', category: 'programming', aliases: ['verilog', 'systemverilog'] },
  { canonical: 'VHDL', category: 'programming', aliases: ['vhdl'] },
  { canonical: 'Assembly', category: 'programming', aliases: ['assembly', 'arm assembly', 'x86 assembly'] },
  { canonical: 'HTML', category: 'programming', aliases: ['html', 'html5'] },
  { canonical: 'CSS', category: 'programming', aliases: ['css', 'css3', 'scss', 'sass'] },
  { canonical: 'Bash', category: 'programming', aliases: ['bash', 'shell scripting', 'powershell'] },

  // Frameworks & Libraries
  { canonical: 'React', category: 'framework', aliases: ['react', 'react.js', 'reactjs'] },
  { canonical: 'Next.js', category: 'framework', aliases: ['next.js', 'nextjs'] },
  { canonical: 'Angular', category: 'framework', aliases: ['angular', 'angularjs'] },
  { canonical: 'Vue.js', category: 'framework', aliases: ['vue', 'vue.js', 'vuejs'] },
  { canonical: 'Node.js', category: 'framework', aliases: ['node.js', 'nodejs', 'node'] },
  { canonical: 'Express.js', category: 'framework', aliases: ['express', 'express.js', 'expressjs'] },
  { canonical: 'Django', category: 'framework', aliases: ['django', 'django rest framework', 'drf'] },
  { canonical: 'Flask', category: 'framework', aliases: ['flask'] },
  { canonical: 'FastAPI', category: 'framework', aliases: ['fastapi'] },
  { canonical: 'Spring Boot', category: 'framework', aliases: ['spring boot', 'spring', 'spring framework'] },
  { canonical: 'Tailwind CSS', category: 'framework', aliases: ['tailwind', 'tailwind css', 'tailwindcss'] },
  { canonical: 'Bootstrap', category: 'framework', aliases: ['bootstrap'] },
  { canonical: 'Redux', category: 'framework', aliases: ['redux', 'redux toolkit'] },
  { canonical: 'TensorFlow', category: 'framework', aliases: ['tensorflow', 'tf'] },
  { canonical: 'PyTorch', category: 'framework', aliases: ['pytorch'] },
  { canonical: 'scikit-learn', category: 'framework', aliases: ['scikit-learn', 'sklearn'] },
  { canonical: 'Pandas', category: 'framework', aliases: ['pandas'] },
  { canonical: 'NumPy', category: 'framework', aliases: ['numpy'] },
  { canonical: 'OpenCV', category: 'framework', aliases: ['opencv'] },
  { canonical: 'Keras', category: 'framework', aliases: ['keras'] },
  { canonical: 'Flutter', category: 'framework', aliases: ['flutter', 'dart'] },
  { canonical: 'React Native', category: 'framework', aliases: ['react native'] },
  { canonical: 'GraphQL', category: 'framework', aliases: ['graphql'] },
  { canonical: 'REST API', category: 'framework', aliases: ['rest api', 'restful api', 'rest apis', 'restful services', 'rest'] },
  { canonical: 'FreeRTOS', category: 'framework', aliases: ['freertos', 'rtos', 'real-time operating system'] },
  { canonical: 'Embedded Linux', category: 'framework', aliases: ['embedded linux', 'yocto', 'buildroot'] },
  { canonical: 'ROS', category: 'framework', aliases: ['ros', 'ros2', 'robot operating system'] },
  { canonical: 'JUnit', category: 'framework', aliases: ['junit'] },
  { canonical: 'Jest', category: 'framework', aliases: ['jest'] },
  { canonical: 'Pytest', category: 'framework', aliases: ['pytest'] },
  { canonical: 'Cypress', category: 'framework', aliases: ['cypress'] },
  { canonical: 'Selenium', category: 'framework', aliases: ['selenium'] },

  // Databases
  { canonical: 'PostgreSQL', category: 'database', aliases: ['postgresql', 'postgres', 'psql'] },
  { canonical: 'MySQL', category: 'database', aliases: ['mysql'] },
  { canonical: 'SQLite', category: 'database', aliases: ['sqlite'] },
  { canonical: 'MongoDB', category: 'database', aliases: ['mongodb', 'mongo'] },
  { canonical: 'Redis', category: 'database', aliases: ['redis'] },
  { canonical: 'Firebase', category: 'database', aliases: ['firebase', 'firestore'] },
  { canonical: 'Supabase', category: 'database', aliases: ['supabase'] },
  { canonical: 'DynamoDB', category: 'database', aliases: ['dynamodb'] },
  { canonical: 'Oracle DB', category: 'database', aliases: ['oracle db', 'oracle database'] },
  { canonical: 'SQL Server', category: 'database', aliases: ['sql server', 'mssql'] },
  { canonical: 'Elasticsearch', category: 'database', aliases: ['elasticsearch'] },

  // Cloud & Platforms
  { canonical: 'AWS', category: 'cloud_platform', aliases: ['aws', 'amazon web services', 'ec2', 's3', 'lambda'] },
  { canonical: 'Azure', category: 'cloud_platform', aliases: ['azure', 'microsoft azure'] },
  { canonical: 'Google Cloud', category: 'cloud_platform', aliases: ['gcp', 'google cloud', 'google cloud platform'] },
  { canonical: 'Docker', category: 'cloud_platform', aliases: ['docker', 'containerization'] },
  { canonical: 'Kubernetes', category: 'cloud_platform', aliases: ['kubernetes', 'k8s'] },
  { canonical: 'Linux', category: 'cloud_platform', aliases: ['linux', 'ubuntu', 'unix'] },
  { canonical: 'Vercel', category: 'cloud_platform', aliases: ['vercel'] },
  { canonical: 'Netlify', category: 'cloud_platform', aliases: ['netlify'] },
  { canonical: 'Heroku', category: 'cloud_platform', aliases: ['heroku'] },
  { canonical: 'Terraform', category: 'cloud_platform', aliases: ['terraform'] },
  { canonical: 'Jenkins', category: 'cloud_platform', aliases: ['jenkins'] },
  { canonical: 'GitHub Actions', category: 'cloud_platform', aliases: ['github actions'] },
  { canonical: 'CI/CD', category: 'cloud_platform', aliases: ['ci/cd', 'cicd', 'continuous integration', 'continuous deployment'] },

  // Software Tools
  { canonical: 'Git', category: 'tool', aliases: ['git', 'version control'] },
  { canonical: 'GitHub', category: 'tool', aliases: ['github'] },
  { canonical: 'GitLab', category: 'tool', aliases: ['gitlab'] },
  { canonical: 'Jira', category: 'tool', aliases: ['jira'] },
  { canonical: 'Postman', category: 'tool', aliases: ['postman'] },
  { canonical: 'Figma', category: 'tool', aliases: ['figma'] },
  { canonical: 'VS Code', category: 'tool', aliases: ['vs code', 'vscode', 'visual studio code'] },
  { canonical: 'CMake', category: 'tool', aliases: ['cmake', 'makefile', 'make'] },
  { canonical: 'GDB', category: 'tool', aliases: ['gdb', 'debugger'] },
  { canonical: 'Oscilloscope', category: 'tool', aliases: ['oscilloscope', 'dso', 'logic analyzer'] },
  { canonical: 'Multimeter', category: 'tool', aliases: ['multimeter', 'dmm'] },
  { canonical: 'KiCad', category: 'tool', aliases: ['kicad', 'eagle', 'altium', 'altium designer', 'pcb design'] },
  { canonical: 'LTspice', category: 'tool', aliases: ['ltspice', 'pspice', 'proteus', 'multisim'] },
  { canonical: 'Vivado', category: 'tool', aliases: ['vivado', 'quartus', 'modelsim'] },
  { canonical: 'AutoCAD', category: 'tool', aliases: ['autocad', 'solidworks', 'catia'] },
  { canonical: 'Keil uVision', category: 'tool', aliases: ['keil', 'keil uvision', 'mplab', 'stm32cubeide', 'arduino ide'] },
  { canonical: 'Excel', category: 'tool', aliases: ['excel', 'microsoft excel', 'power bi', 'tableau'] },
  { canonical: 'Webpack', category: 'tool', aliases: ['webpack', 'vite'] },
  { canonical: 'Nginx', category: 'tool', aliases: ['nginx'] },
  { canonical: 'Kafka', category: 'tool', aliases: ['kafka', 'apache kafka'] },

  // Hardware Technologies & Communication Protocols
  { canonical: 'ARM Cortex-M', category: 'hardware_protocol', aliases: ['arm', 'arm cortex', 'arm cortex-m', 'cortex-m'] },
  { canonical: 'STM32', category: 'hardware_protocol', aliases: ['stm32'] },
  { canonical: 'ESP32', category: 'hardware_protocol', aliases: ['esp32', 'esp8266'] },
  { canonical: 'Arduino', category: 'hardware_protocol', aliases: ['arduino'] },
  { canonical: 'Raspberry Pi', category: 'hardware_protocol', aliases: ['raspberry pi', 'rpi'] },
  { canonical: 'Microcontroller', category: 'hardware_protocol', aliases: ['microcontroller', 'microcontrollers', 'mcu'] },
  { canonical: 'FPGA', category: 'hardware_protocol', aliases: ['fpga', 'cpld', 'asic', 'rtl'] },
  { canonical: 'VLSI', category: 'hardware_protocol', aliases: ['vlsi', 'cmos'] },
  { canonical: 'UART', category: 'hardware_protocol', aliases: ['uart', 'usart', 'serial communication'] },
  { canonical: 'SPI', category: 'hardware_protocol', aliases: ['spi'] },
  { canonical: 'I2C', category: 'hardware_protocol', aliases: ['i2c', 'i²c', 'twi'] },
  { canonical: 'CAN', category: 'hardware_protocol', aliases: ['can', 'can bus', 'canbus'] },
  { canonical: 'MQTT', category: 'hardware_protocol', aliases: ['mqtt'] },
  { canonical: 'BLE', category: 'hardware_protocol', aliases: ['ble', 'bluetooth low energy', 'bluetooth'] },
  { canonical: 'HTTP/HTTPS', category: 'hardware_protocol', aliases: ['http', 'https', 'http/https', 'websocket', 'websockets'] },
  { canonical: 'TCP/IP', category: 'hardware_protocol', aliases: ['tcp/ip', 'tcp', 'udp', 'socket programming'] },
  { canonical: 'Modbus', category: 'hardware_protocol', aliases: ['modbus', 'rs-485', 'rs485', 'rs-232', 'rs232'] },
  { canonical: 'Zigbee', category: 'hardware_protocol', aliases: ['zigbee', 'lora', 'lorawan'] },
  { canonical: 'ADC/DAC', category: 'hardware_protocol', aliases: ['adc', 'dac', 'pwm', 'gpio', 'dma', 'timers', 'interrupts'] },
  { canonical: 'JTAG/SWD', category: 'hardware_protocol', aliases: ['jtag', 'swd'] },
  { canonical: 'USB', category: 'hardware_protocol', aliases: ['usb'] },
  { canonical: 'Ethernet', category: 'hardware_protocol', aliases: ['ethernet'] },
  { canonical: 'Sensors & Actuators', category: 'hardware_protocol', aliases: ['sensors', 'actuators', 'imu', 'ultrasonic', 'gps'] },

  // Domain Concepts
  { canonical: 'Machine Learning', category: 'domain', aliases: ['machine learning', 'ml'] },
  { canonical: 'Deep Learning', category: 'domain', aliases: ['deep learning', 'neural networks', 'cnn', 'rnn', 'transformers'] },
  { canonical: 'NLP', category: 'domain', aliases: ['nlp', 'natural language processing', 'llm', 'generative ai'] },
  { canonical: 'Computer Vision', category: 'domain', aliases: ['computer vision', 'image processing'] },
  { canonical: 'Data Structures & Algorithms', category: 'domain', aliases: ['data structures', 'algorithms', 'dsa', 'oop', 'object-oriented programming'] },
  { canonical: 'System Design', category: 'domain', aliases: ['system design', 'microservices', 'distributed systems'] },
  { canonical: 'Agile/Scrum', category: 'domain', aliases: ['agile', 'scrum', 'kanban', 'sdlc'] },
  { canonical: 'Embedded Systems', category: 'domain', aliases: ['embedded systems', 'firmware', 'firmware development', 'bare-metal'] },
  { canonical: 'IoT', category: 'domain', aliases: ['iot', 'internet of things'] },
  { canonical: 'Digital Signal Processing', category: 'domain', aliases: ['dsp', 'digital signal processing', 'fft'] },
  { canonical: 'PCB Design', category: 'domain', aliases: ['pcb', 'pcb design', 'schematic capture', 'soldering'] },
  { canonical: 'Unit Testing', category: 'domain', aliases: ['unit testing', 'integration testing', 'automated testing', 'qa', 'tdd'] },
  { canonical: 'Cybersecurity', category: 'domain', aliases: ['cybersecurity', 'oauth', 'jwt', 'rbac', 'authentication', 'encryption', 'owasp'] },
  { canonical: 'Data Analytics', category: 'domain', aliases: ['data analysis', 'data analytics', 'etl', 'data visualization', 'statistics'] },
  { canonical: 'Full-Stack Development', category: 'domain', aliases: ['full-stack', 'full stack', 'fullstack'] },
  { canonical: 'Frontend Development', category: 'domain', aliases: ['frontend', 'front-end', 'ui/ux', 'responsive design', 'accessibility'] },
  { canonical: 'Backend Development', category: 'domain', aliases: ['backend', 'back-end', 'server-side', 'api development'] },
  { canonical: 'DevOps', category: 'domain', aliases: ['devops', 'sre', 'infrastructure as code', 'monitoring'] },

  // Soft Skills
  { canonical: 'Communication', category: 'soft_skill', aliases: ['communication', 'written communication', 'verbal communication', 'presentation'] },
  { canonical: 'Teamwork', category: 'soft_skill', aliases: ['teamwork', 'collaboration', 'cross-functional', 'team player'] },
  { canonical: 'Leadership', category: 'soft_skill', aliases: ['leadership', 'mentoring', 'led a team', 'project management'] },
  { canonical: 'Problem Solving', category: 'soft_skill', aliases: ['problem solving', 'problem-solving', 'troubleshooting', 'debugging', 'root cause analysis'] },
  { canonical: 'Analytical Thinking', category: 'soft_skill', aliases: ['analytical thinking', 'analytical skills', 'critical thinking'] },
  { canonical: 'Time Management', category: 'soft_skill', aliases: ['time management', 'prioritization', 'meeting deadlines'] },
  { canonical: 'Adaptability', category: 'soft_skill', aliases: ['adaptability', 'self-motivated', 'fast-paced', 'flexible'] },
  { canonical: 'Documentation', category: 'soft_skill', aliases: ['documentation', 'technical writing', 'specification'] },
];

// Semantic / related cluster map for partial matching
const RELATED_CLUSTERS: string[][] = [
  ['React', 'Next.js', 'Vue.js', 'Angular', 'Frontend Development'],
  ['Node.js', 'Express.js', 'Django', 'Flask', 'FastAPI', 'Spring Boot', 'Backend Development'],
  ['PostgreSQL', 'MySQL', 'SQLite', 'Oracle DB', 'SQL Server', 'SQL'],
  ['MongoDB', 'Firebase', 'Supabase', 'DynamoDB'],
  ['AWS', 'Azure', 'Google Cloud', 'Docker', 'Kubernetes', 'DevOps'],
  ['GitHub Actions', 'Jenkins', 'CI/CD'],
  ['STM32', 'ESP32', 'ARM Cortex-M', 'Arduino', 'Microcontroller', 'Embedded Systems'],
  ['UART', 'SPI', 'I2C', 'CAN', 'Modbus', 'RS-485'],
  ['MQTT', 'BLE', 'Zigbee', 'IoT'],
  ['PyTorch', 'TensorFlow', 'Keras', 'scikit-learn', 'Machine Learning', 'Deep Learning'],
  ['Jest', 'Pytest', 'JUnit', 'Cypress', 'Selenium', 'Unit Testing'],
  ['Git', 'GitHub', 'GitLab'],
  ['C', 'C++', 'Embedded Systems'],
  ['JavaScript', 'TypeScript'],
  ['KiCad', 'LTspice', 'PCB Design'],
];

function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function buildTokenRegex(token: string): RegExp {
  const escaped = escapeRegex(token);
  const startsWord = /^[A-Za-z0-9]/.test(token);
  const endsWord = /[A-Za-z0-9]$/.test(token);
  const prefix = startsWord ? '(?<![A-Za-z0-9+#])' : '';
  const suffix = endsWord ? '(?![A-Za-z0-9+#])' : '';
  return new RegExp(`${prefix}${escaped}${suffix}`, 'gi');
}

export function countTermOccurrences(text: string, term: string): number {
  if (!term || term.trim().length === 0) return 0;
  // Special safe match for single-letter "C" so we don't match every word containing c
  if (term.toLowerCase() === 'c') {
    const matches = text.match(/(?:^|[\s,;/(|:])C(?=$|[\s,;/)|:])/g);
    return matches ? matches.length : 0;
  }
  const regex = buildTokenRegex(term.trim());
  const matches = text.match(regex);
  return matches ? matches.length : 0;
}

export function extractResumeTaxonomySkills(text: string): {
  entry: TaxonomyEntry;
  count: number;
  matchedAlias: string;
}[] {
  const found: { entry: TaxonomyEntry; count: number; matchedAlias: string }[] = [];

  for (const entry of TECH_TAXONOMY) {
    let totalCount = 0;
    let firstAlias = '';

    for (const alias of entry.aliases) {
      const c = countTermOccurrences(text, alias);
      if (c > 0) {
        totalCount += c;
        if (!firstAlias) firstAlias = alias;
      }
    }

    if (totalCount > 0) {
      found.push({ entry, count: totalCount, matchedAlias: firstAlias });
    }
  }

  return found.sort((a, b) => b.count - a.count);
}

function findSnippetEvidence(text: string, term: string): string | null {
  const lines = text.split('\n');
  const lowerTerm = term.toLowerCase();
  for (const line of lines) {
    if (line.toLowerCase().includes(lowerTerm)) {
      return line.trim().slice(0, 120);
    }
  }
  return null;
}

function findRelatedInResume(
  canonical: string,
  resumeCanonicalSet: Set<string>
): string | null {
  for (const cluster of RELATED_CLUSTERS) {
    if (cluster.includes(canonical)) {
      const other = cluster.find((item) => item !== canonical && resumeCanonicalSet.has(item));
      if (other) return other;
    }
  }
  return null;
}

function splitCustomSkillTerms(raw?: string): string[] {
  if (!raw) return [];
  return Array.from(
    new Set(
      raw
        .split(/[,;\n•|]+/)
        .map((s) => s.replace(/^[-*\s]+/, '').trim())
        .filter((s) => s.length >= 2 && s.length <= 45)
    )
  );
}

export function analyzeKeywordsAgainstJD(
  resumeText: string,
  jdFullText: string,
  requiredSkillsRaw?: string,
  preferredSkillsRaw?: string
): KeywordAnalysisResult {
  const resumeFound = extractResumeTaxonomySkills(resumeText);
  const resumeByCanonical = new Map(resumeFound.map((f) => [f.entry.canonical, f]));
  const resumeCanonicalSet = new Set(resumeByCanonical.keys());

  const reqTextLower = (requiredSkillsRaw || '').toLowerCase();
  const prefTextLower = (preferredSkillsRaw || '').toLowerCase();

  const itemsMap = new Map<string, KeywordMatchItem>();

  // 1. Scan taxonomy terms inside JD
  for (const entry of TECH_TAXONOMY) {
    let jdCount = 0;
    for (const alias of entry.aliases) {
      jdCount += countTermOccurrences(jdFullText, alias);
    }
    if (jdCount === 0) continue;

    // Determine importance & weight
    const inRequired =
      reqTextLower.length > 0 && entry.aliases.some((a) => countTermOccurrences(reqTextLower, a) > 0);
    const inPreferred =
      !inRequired &&
      prefTextLower.length > 0 &&
      entry.aliases.some((a) => countTermOccurrences(prefTextLower, a) > 0);

    const importance: KeywordMatchItem['importance'] = inRequired
      ? 'required'
      : inPreferred
        ? 'preferred'
        : entry.category === 'soft_skill'
          ? 'preferred'
          : 'general';

    const weight = importance === 'required' ? 3 : importance === 'general' ? 2 : 1;

    const resumeHit = resumeByCanonical.get(entry.canonical);
    let status: MatchStatus = 'Missing';
    let matchType: KeywordMatchItem['matchType'] = 'none';
    let matchedTerm: string | null = null;
    let resumeEvidence: string | null = null;
    let freqInResume = 0;

    if (resumeHit) {
      status = 'Matched';
      freqInResume = resumeHit.count;
      matchedTerm = resumeHit.matchedAlias;
      const isCanonicalExact = resumeHit.matchedAlias.toLowerCase() === entry.canonical.toLowerCase();
      matchType = isCanonicalExact ? 'exact' : 'acronym_fullform';
      resumeEvidence = findSnippetEvidence(resumeText, resumeHit.matchedAlias);
    } else {
      const related = findRelatedInResume(entry.canonical, resumeCanonicalSet);
      if (related) {
        status = 'Partial';
        matchType = 'semantic';
        matchedTerm = related;
        resumeEvidence = `Related skill identified in resume: ${related}`;
      }
    }

    const truthfulSuggestion =
      status === 'Missing'
        ? `If you have genuine hands-on experience with ${entry.canonical}, mention it in your Technical Skills section and describe where you applied it. Do not add it if you have not used it.`
        : status === 'Partial'
          ? `Your resume shows related experience with ${matchedTerm}. If you have also worked with ${entry.canonical}, state it explicitly.`
          : undefined;

    itemsMap.set(entry.canonical.toLowerCase(), {
      keyword: entry.canonical,
      normalized: entry.canonical.toLowerCase(),
      category: entry.category,
      importance,
      weight,
      status,
      frequencyInResume: freqInResume,
      frequencyInJD: jdCount,
      matchType,
      resumeEvidence,
      matchedTerm,
      truthfulSuggestion,
    });
  }

  // 2. Also inspect user-entered Required & Preferred skill phrases not already in taxonomy
  const addCustomTerms = (terms: string[], importance: 'required' | 'preferred') => {
    const weight = importance === 'required' ? 3 : 1;
    for (const term of terms) {
      const lower = term.toLowerCase();
      if (itemsMap.has(lower)) continue;
      // Avoid duplicating if already matched via taxonomy alias
      const alreadyCovered = Array.from(itemsMap.values()).some(
        (existing) => existing.normalized === lower || lower.includes(existing.normalized) && existing.normalized.length >= 4
      );
      if (alreadyCovered) continue;

      const freq = countTermOccurrences(resumeText, term);
      let status: MatchStatus = 'Missing';
      let matchType: KeywordMatchItem['matchType'] = 'none';
      let evidence: string | null = null;
      let matchedTerm: string | null = null;

      if (freq > 0) {
        status = 'Matched';
        matchType = 'exact';
        matchedTerm = term;
        evidence = findSnippetEvidence(resumeText, term);
      } else {
        // Check token overlap for partial match
        const words = lower.split(/\s+/).filter((w) => w.length >= 3);
        const hits = words.filter((w) => countTermOccurrences(resumeText, w) > 0);
        if (words.length >= 2 && hits.length >= Math.ceil(words.length / 2)) {
          status = 'Partial';
          matchType = 'partial';
          matchedTerm = hits.join(', ');
          evidence = `Partial wording match found: ${hits.join(', ')}`;
        }
      }

      itemsMap.set(lower, {
        keyword: term,
        normalized: lower,
        category: 'general',
        importance,
        weight,
        status,
        frequencyInResume: freq,
        frequencyInJD: 1,
        matchType,
        resumeEvidence: evidence,
        matchedTerm,
        truthfulSuggestion:
          status === 'Missing'
            ? `Consider highlighting truthful experience with "${term}" if applicable to your background.`
            : undefined,
      });
    }
  };

  addCustomTerms(splitCustomSkillTerms(requiredSkillsRaw), 'required');
  addCustomTerms(splitCustomSkillTerms(preferredSkillsRaw), 'preferred');

  const allItems = Array.from(itemsMap.values()).sort((a, b) => b.weight - a.weight || b.frequencyInJD - a.frequencyInJD);
  const matched = allItems.filter((i) => i.status === 'Matched');
  const partial = allItems.filter((i) => i.status === 'Partial');
  const missing = allItems.filter((i) => i.status === 'Missing');

  const totalWeight = allItems.reduce((sum, i) => sum + i.weight, 0);
  const matchedWeight = allItems.reduce((sum, i) => {
    if (i.status === 'Matched') return sum + i.weight;
    if (i.status === 'Partial') return sum + i.weight * 0.5;
    return sum;
  }, 0);

  const weightedMatchPercentage =
    totalWeight > 0 ? Math.round((matchedWeight / totalWeight) * 100) : 0;

  return {
    matched,
    partial,
    missing,
    totalWeight,
    matchedWeight: Number(matchedWeight.toFixed(1)),
    weightedMatchPercentage,
    topResumeKeywords: resumeFound.slice(0, 20).map((r) => ({
      term: r.entry.canonical,
      count: r.count,
      category: r.entry.category,
    })),
  };
}

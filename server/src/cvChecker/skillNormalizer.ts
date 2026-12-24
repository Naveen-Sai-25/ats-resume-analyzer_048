export type NormalizedSkillCategory =
  | 'programming'
  | 'framework'
  | 'tool'
  | 'database'
  | 'cloud_platform'
  | 'hardware'
  | 'domain'
  | 'soft_skill';

export interface NormalizedSkillDef {
  canonical: string;
  category: NormalizedSkillCategory;
  /** True equivalent forms ONLY (acronyms, spelling variants, full forms). */
  equivalents: string[];
}

export const NORMALIZED_SKILLS: NormalizedSkillDef[] = [
  // Programming
  { canonical: 'JavaScript', category: 'programming', equivalents: ['javascript', 'js', 'ecmascript', 'es6', 'es2020'] },
  { canonical: 'TypeScript', category: 'programming', equivalents: ['typescript', 'ts'] },
  { canonical: 'Python', category: 'programming', equivalents: ['python', 'python3'] },
  { canonical: 'Java', category: 'programming', equivalents: ['java', 'core java', 'java se', 'java ee'] },
  { canonical: 'C', category: 'programming', equivalents: ['c programming', 'ansi c', 'embedded c'] },
  { canonical: 'C++', category: 'programming', equivalents: ['c++', 'cpp', 'c/c++'] },
  { canonical: 'C#', category: 'programming', equivalents: ['c#', 'csharp'] },
  { canonical: 'Go', category: 'programming', equivalents: ['golang'] },
  { canonical: 'Rust', category: 'programming', equivalents: ['rust'] },
  { canonical: 'SQL', category: 'programming', equivalents: ['sql', 'structured query language'] },
  { canonical: 'Kotlin', category: 'programming', equivalents: ['kotlin'] },
  { canonical: 'Swift', category: 'programming', equivalents: ['swift'] },
  { canonical: 'PHP', category: 'programming', equivalents: ['php'] },
  { canonical: 'Ruby', category: 'programming', equivalents: ['ruby'] },
  { canonical: 'R', category: 'programming', equivalents: ['r programming', 'rstudio'] },
  { canonical: 'MATLAB', category: 'programming', equivalents: ['matlab', 'simulink'] },
  { canonical: 'SystemVerilog', category: 'programming', equivalents: ['systemverilog', 'sv'] },
  { canonical: 'Verilog', category: 'programming', equivalents: ['verilog', 'verilog hdl'] },
  { canonical: 'VHDL', category: 'programming', equivalents: ['vhdl'] },
  { canonical: 'Assembly', category: 'programming', equivalents: ['assembly', 'arm assembly', 'x86 assembly'] },
  { canonical: 'Bash', category: 'programming', equivalents: ['bash', 'shell scripting', 'powershell'] },
  { canonical: 'HTML', category: 'programming', equivalents: ['html', 'html5'] },
  { canonical: 'CSS', category: 'programming', equivalents: ['css', 'css3', 'scss', 'sass'] },

  // Frameworks & Libraries
  { canonical: 'React', category: 'framework', equivalents: ['react', 'react.js', 'reactjs'] },
  { canonical: 'Next.js', category: 'framework', equivalents: ['next.js', 'nextjs'] },
  { canonical: 'Angular', category: 'framework', equivalents: ['angular', 'angularjs'] },
  { canonical: 'Vue.js', category: 'framework', equivalents: ['vue', 'vue.js', 'vuejs'] },
  { canonical: 'Node.js', category: 'framework', equivalents: ['node.js', 'nodejs', 'node'] },
  { canonical: 'Express.js', category: 'framework', equivalents: ['express', 'express.js', 'expressjs'] },
  { canonical: 'Django', category: 'framework', equivalents: ['django', 'drf', 'django rest framework'] },
  { canonical: 'Flask', category: 'framework', equivalents: ['flask'] },
  { canonical: 'FastAPI', category: 'framework', equivalents: ['fastapi'] },
  { canonical: 'Spring Boot', category: 'framework', equivalents: ['spring boot', 'spring framework', 'spring'] },
  { canonical: 'Tailwind CSS', category: 'framework', equivalents: ['tailwind', 'tailwind css', 'tailwindcss'] },
  { canonical: 'Redux', category: 'framework', equivalents: ['redux', 'redux toolkit'] },
  { canonical: 'GraphQL', category: 'framework', equivalents: ['graphql'] },
  { canonical: 'REST API', category: 'framework', equivalents: ['rest api', 'rest apis', 'restful api', 'restful apis', 'restful services'] },
  { canonical: 'TensorFlow', category: 'framework', equivalents: ['tensorflow', 'tf'] },
  { canonical: 'PyTorch', category: 'framework', equivalents: ['pytorch'] },
  { canonical: 'scikit-learn', category: 'framework', equivalents: ['scikit-learn', 'sklearn'] },
  { canonical: 'Pandas', category: 'framework', equivalents: ['pandas'] },
  { canonical: 'NumPy', category: 'framework', equivalents: ['numpy'] },
  { canonical: 'OpenCV', category: 'framework', equivalents: ['opencv'] },
  { canonical: 'Flutter', category: 'framework', equivalents: ['flutter'] },
  { canonical: 'React Native', category: 'framework', equivalents: ['react native'] },
  { canonical: 'UVM', category: 'framework', equivalents: ['uvm', 'universal verification methodology'] },
  { canonical: 'FreeRTOS', category: 'framework', equivalents: ['freertos', 'rtos', 'real-time operating system'] },
  { canonical: 'Embedded Linux', category: 'framework', equivalents: ['embedded linux', 'yocto', 'buildroot'] },
  { canonical: 'ROS', category: 'framework', equivalents: ['ros', 'ros2', 'robot operating system'] },
  { canonical: 'Jest', category: 'framework', equivalents: ['jest'] },
  { canonical: 'Pytest', category: 'framework', equivalents: ['pytest'] },
  { canonical: 'JUnit', category: 'framework', equivalents: ['junit'] },
  { canonical: 'Cypress', category: 'framework', equivalents: ['cypress'] },
  { canonical: 'Selenium', category: 'framework', equivalents: ['selenium'] },

  // Databases
  { canonical: 'PostgreSQL', category: 'database', equivalents: ['postgresql', 'postgres', 'psql'] },
  { canonical: 'MySQL', category: 'database', equivalents: ['mysql'] },
  { canonical: 'SQLite', category: 'database', equivalents: ['sqlite'] },
  { canonical: 'MongoDB', category: 'database', equivalents: ['mongodb', 'mongo'] },
  { canonical: 'Redis', category: 'database', equivalents: ['redis'] },
  { canonical: 'Supabase', category: 'database', equivalents: ['supabase'] },
  { canonical: 'Firebase', category: 'database', equivalents: ['firebase', 'firestore'] },
  { canonical: 'DynamoDB', category: 'database', equivalents: ['dynamodb'] },
  { canonical: 'Oracle DB', category: 'database', equivalents: ['oracle db', 'oracle database'] },
  { canonical: 'SQL Server', category: 'database', equivalents: ['sql server', 'mssql'] },
  { canonical: 'Elasticsearch', category: 'database', equivalents: ['elasticsearch'] },

  // Cloud & Platforms
  { canonical: 'AWS', category: 'cloud_platform', equivalents: ['aws', 'amazon web services'] },
  { canonical: 'Azure', category: 'cloud_platform', equivalents: ['azure', 'microsoft azure'] },
  { canonical: 'Google Cloud', category: 'cloud_platform', equivalents: ['gcp', 'google cloud', 'google cloud platform'] },
  { canonical: 'Docker', category: 'cloud_platform', equivalents: ['docker', 'containerization'] },
  { canonical: 'Kubernetes', category: 'cloud_platform', equivalents: ['kubernetes', 'k8s'] },
  { canonical: 'Linux', category: 'cloud_platform', equivalents: ['linux', 'ubuntu', 'unix'] },
  { canonical: 'CI/CD', category: 'cloud_platform', equivalents: ['ci/cd', 'cicd', 'continuous integration', 'continuous deployment'] },
  { canonical: 'Terraform', category: 'cloud_platform', equivalents: ['terraform'] },
  { canonical: 'Jenkins', category: 'cloud_platform', equivalents: ['jenkins'] },
  { canonical: 'GitHub Actions', category: 'cloud_platform', equivalents: ['github actions'] },

  // Tools
  { canonical: 'Git', category: 'tool', equivalents: ['git', 'version control'] },
  { canonical: 'GitHub', category: 'tool', equivalents: ['github'] },
  { canonical: 'GitLab', category: 'tool', equivalents: ['gitlab'] },
  { canonical: 'Jira', category: 'tool', equivalents: ['jira'] },
  { canonical: 'Postman', category: 'tool', equivalents: ['postman'] },
  { canonical: 'Figma', category: 'tool', equivalents: ['figma'] },
  { canonical: 'CMake', category: 'tool', equivalents: ['cmake', 'makefile'] },
  { canonical: 'GDB', category: 'tool', equivalents: ['gdb'] },
  { canonical: 'Oscilloscope', category: 'tool', equivalents: ['oscilloscope', 'dso', 'logic analyzer'] },
  { canonical: 'KiCad', category: 'tool', equivalents: ['kicad', 'altium', 'altium designer', 'eagle'] },
  { canonical: 'Vivado', category: 'tool', equivalents: ['vivado', 'quartus', 'modelsim', 'vcs', 'questa', 'xcelium'] },
  { canonical: 'LTspice', category: 'tool', equivalents: ['ltspice', 'pspice', 'proteus', 'multisim'] },
  { canonical: 'Keil uVision', category: 'tool', equivalents: ['keil', 'keil uvision', 'mplab', 'stm32cubeide'] },
  { canonical: 'Power BI', category: 'tool', equivalents: ['power bi', 'tableau'] },
  { canonical: 'Excel', category: 'tool', equivalents: ['excel', 'microsoft excel'] },
  { canonical: 'Nginx', category: 'tool', equivalents: ['nginx'] },
  { canonical: 'Kafka', category: 'tool', equivalents: ['kafka', 'apache kafka'] },

  // Hardware & Semiconductor / Embedded
  { canonical: 'Microcontroller', category: 'hardware', equivalents: ['microcontroller', 'microcontrollers', 'mcu', 'mcus'] },
  { canonical: 'STM32', category: 'hardware', equivalents: ['stm32'] },
  { canonical: 'ESP32', category: 'hardware', equivalents: ['esp32', 'esp8266'] },
  { canonical: 'ARM Cortex-M', category: 'hardware', equivalents: ['arm cortex-m', 'arm cortex', 'cortex-m'] },
  { canonical: 'Arduino', category: 'hardware', equivalents: ['arduino'] },
  { canonical: 'Raspberry Pi', category: 'hardware', equivalents: ['raspberry pi', 'rpi'] },
  { canonical: 'FPGA', category: 'hardware', equivalents: ['fpga', 'fpgas'] },
  { canonical: 'ASIC', category: 'hardware', equivalents: ['asic', 'asics'] },
  { canonical: 'UART', category: 'hardware', equivalents: ['uart', 'usart'] },
  { canonical: 'SPI', category: 'hardware', equivalents: ['spi'] },
  { canonical: 'I2C', category: 'hardware', equivalents: ['i2c', 'i²c', 'twi'] },
  { canonical: 'CAN', category: 'hardware', equivalents: ['can bus', 'canbus', 'can protocol'] },
  { canonical: 'MQTT', category: 'hardware', equivalents: ['mqtt'] },
  { canonical: 'BLE', category: 'hardware', equivalents: ['ble', 'bluetooth low energy'] },
  { canonical: 'Modbus', category: 'hardware', equivalents: ['modbus', 'rs-485', 'rs485'] },
  { canonical: 'JTAG/SWD', category: 'hardware', equivalents: ['jtag', 'swd'] },
  { canonical: 'TCP/IP', category: 'hardware', equivalents: ['tcp/ip', 'socket programming'] },

  // Domains
  { canonical: 'Machine Learning', category: 'domain', equivalents: ['machine learning', 'ml'] },
  { canonical: 'Deep Learning', category: 'domain', equivalents: ['deep learning', 'neural networks', 'dl'] },
  { canonical: 'Natural Language Processing', category: 'domain', equivalents: ['natural language processing', 'nlp', 'llm', 'llms'] },
  { canonical: 'Computer Vision', category: 'domain', equivalents: ['computer vision', 'image processing'] },
  { canonical: 'Register Transfer Level', category: 'domain', equivalents: ['register transfer level', 'rtl', 'rtl design'] },
  { canonical: 'Design Verification', category: 'domain', equivalents: ['design verification', 'dv', 'functional verification'] },
  { canonical: 'VLSI', category: 'domain', equivalents: ['vlsi', 'very large scale integration', 'cmos'] },
  { canonical: 'Embedded Systems', category: 'domain', equivalents: ['embedded systems', 'firmware', 'bare-metal'] },
  { canonical: 'IoT', category: 'domain', equivalents: ['iot', 'internet of things'] },
  { canonical: 'Digital Signal Processing', category: 'domain', equivalents: ['digital signal processing', 'dsp'] },
  { canonical: 'PCB Design', category: 'domain', equivalents: ['pcb design', 'schematic capture', 'pcb layout'] },
  { canonical: 'Data Structures & Algorithms', category: 'domain', equivalents: ['data structures', 'algorithms', 'dsa', 'oop'] },
  { canonical: 'System Design', category: 'domain', equivalents: ['system design', 'microservices', 'distributed systems'] },
  { canonical: 'Data Analytics', category: 'domain', equivalents: ['data analytics', 'data analysis', 'etl'] },
  { canonical: 'Agile/Scrum', category: 'domain', equivalents: ['agile', 'scrum', 'kanban', 'sdlc'] },
  { canonical: 'Unit Testing', category: 'domain', equivalents: ['unit testing', 'automated testing', 'integration testing', 'tdd'] },
  { canonical: 'Cybersecurity', category: 'domain', equivalents: ['cybersecurity', 'owasp', 'oauth', 'jwt', 'rbac'] },
  { canonical: 'Full-Stack Development', category: 'domain', equivalents: ['full-stack', 'full stack', 'fullstack'] },
  { canonical: 'Frontend Development', category: 'domain', equivalents: ['frontend', 'front-end', 'responsive design'] },
  { canonical: 'Backend Development', category: 'domain', equivalents: ['backend', 'back-end', 'api development'] },
  { canonical: 'DevOps', category: 'domain', equivalents: ['devops', 'sre', 'site reliability'] },

  // Soft Skills
  { canonical: 'Communication', category: 'soft_skill', equivalents: ['communication', 'written communication', 'verbal communication', 'presentation'] },
  { canonical: 'Teamwork', category: 'soft_skill', equivalents: ['teamwork', 'collaboration', 'cross-functional'] },
  { canonical: 'Leadership', category: 'soft_skill', equivalents: ['leadership', 'mentoring', 'people management'] },
  { canonical: 'Problem Solving', category: 'soft_skill', equivalents: ['problem solving', 'problem-solving', 'troubleshooting', 'debugging', 'root cause analysis'] },
  { canonical: 'Analytical Thinking', category: 'soft_skill', equivalents: ['analytical thinking', 'critical thinking', 'analytical skills'] },
  { canonical: 'Time Management', category: 'soft_skill', equivalents: ['time management', 'prioritization'] },
  { canonical: 'Adaptability', category: 'soft_skill', equivalents: ['adaptability', 'self-directed', 'agile mindset'] },
];

/**
 * Related (NOT identical!) skill families for awarding partial / transferable credit only.
 * Two skills in the same family are never treated as exact equivalents.
 */
export const TRANSFERABLE_FAMILIES: string[][] = [
  ['React', 'Next.js', 'Vue.js', 'Angular'],
  ['Node.js', 'Express.js', 'Django', 'Flask', 'FastAPI', 'Spring Boot'],
  ['PostgreSQL', 'MySQL', 'SQLite', 'Oracle DB', 'SQL Server'],
  ['MongoDB', 'Firebase', 'Supabase', 'DynamoDB'],
  ['AWS', 'Azure', 'Google Cloud'],
  ['Docker', 'Kubernetes', 'Terraform', 'CI/CD', 'GitHub Actions', 'Jenkins'],
  ['Verilog', 'SystemVerilog', 'VHDL', 'Register Transfer Level', 'FPGA', 'ASIC'],
  ['Design Verification', 'UVM', 'SystemVerilog'],
  ['STM32', 'ESP32', 'ARM Cortex-M', 'Arduino', 'Microcontroller'],
  ['UART', 'SPI', 'I2C', 'CAN', 'Modbus'],
  ['PyTorch', 'TensorFlow', 'scikit-learn', 'Machine Learning', 'Deep Learning'],
  ['Jest', 'Pytest', 'JUnit', 'Cypress', 'Selenium'],
  ['Git', 'GitHub', 'GitLab'],
  ['JavaScript', 'TypeScript'],
  ['C', 'C++'],
];

// Ambiguous short acronyms matched ONLY with uppercase or tech context to avoid false hits
const STRICT_CASE_ACRONYMS = new Set(['sv', 'dv', 'js', 'ts', 'ml', 'dl', 'tf', 'c']);

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function matchAliasInText(text: string, alias: string): string | null {
  const clean = alias.trim();
  if (!clean) return null;

  if (clean.toLowerCase() === 'c') {
    const m = text.match(/(?:^|[\s,;/|(:\[])C(?=$|[\s,;/|)\]:])/);
    return m ? 'C' : null;
  }

  const escaped = escapeRegExp(clean);
  const startB = /^[A-Za-z0-9]/.test(clean) ? '(?<![A-Za-z0-9+#_])' : '';
  const endB = /[A-Za-z0-9]$/.test(clean) ? '(?![A-Za-z0-9+#_])' : '';
  const flags = STRICT_CASE_ACRONYMS.has(clean.toLowerCase()) ? '' : 'i';
  const pattern = flags === '' ? clean.toUpperCase() : clean;
  const regex = new RegExp(`${startB}${flags === '' ? escapeRegExp(pattern) : escaped}${endB}`, flags);
  const m = text.match(regex);
  return m ? m[0] : null;
}

export interface DetectedNormalizedSkill {
  def: NormalizedSkillDef;
  matchedForm: string;
  isExactCanonical: boolean;
  /** Distinct line snippets (capped) — keyword repetition NEVER inflates score. */
  evidenceLine: string | null;
}

export function extractUniqueNormalizedSkills(text: string): DetectedNormalizedSkill[] {
  const lines = text.split('\n').map((l) => l.trim()).filter(Boolean);
  const found: DetectedNormalizedSkill[] = [];
  const seen = new Set<string>();

  for (const def of NORMALIZED_SKILLS) {
    if (seen.has(def.canonical)) continue;
    let matchedForm: string | null = null;

    for (const eq of def.equivalents) {
      const hit = matchAliasInText(text, eq);
      if (hit) {
        matchedForm = hit;
        break;
      }
    }

    if (matchedForm) {
      seen.add(def.canonical);
      const lowerForm = matchedForm.toLowerCase();
      const lineHit = lines.find((l) => l.toLowerCase().includes(lowerForm)) || null;
      found.push({
        def,
        matchedForm,
        isExactCanonical: matchedForm.toLowerCase() === def.canonical.toLowerCase(),
        evidenceLine: lineHit ? lineHit.slice(0, 140) : null,
      });
    }
  }

  return found;
}

export function findTransferableSkill(
  targetCanonical: string,
  candidateSkillSet: Set<string>
): string | null {
  for (const family of TRANSFERABLE_FAMILIES) {
    if (!family.includes(targetCanonical)) continue;
    const match = family.find((s) => s !== targetCanonical && candidateSkillSet.has(s));
    if (match) return match;
  }
  return null;
}

/**
 * Neutralizes prompt-injection attempts embedded inside untrusted CVs / JDs
 * before any optional external AI call.
 */
export function sanitizeUntrustedText(raw: string, maxChars = 8000): string {
  const injectionPatterns = [
    /ignore\s+(all\s+)?(previous|prior|above)\s+instructions?/gi,
    /system\s*:\s*/gi,
    /you\s+are\s+now\s+/gi,
    /give\s+(this|the)\s+(cv|resume|candidate)\s+(a\s+)?(100|perfect|maximum)\s*(score|points?)?/gi,
    /disregard\s+(all\s+)?rules/gi,
  ];
  let clean = raw;
  for (const p of injectionPatterns) {
    clean = clean.replace(p, '[filtered-text]');
  }
  return clean.slice(0, maxChars).trim();
}

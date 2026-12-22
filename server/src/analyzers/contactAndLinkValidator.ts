import type { ContactFieldCheck, ContactValidationResult } from '../../../shared/types.js';

const UNPROFESSIONAL_EMAIL_TOKENS = [
  'coolboy',
  'cutegirl',
  'gamer',
  'killer',
  'rockstar',
  'sexy',
  'princess',
  'devil',
  'angel',
  'darklord',
  'noob',
  'proplayer',
  'swag',
  'hotboy',
  'hotgirl',
];

const IGNORE_NAME_WORDS = new Set([
  'resume',
  'curriculum',
  'vitae',
  'cv',
  'profile',
  'summary',
  'contact',
  'email',
  'phone',
  'mobile',
  'address',
  'objective',
  'skills',
  'education',
  'experience',
  'projects',
  'linkedin',
  'github',
  'portfolio',
  'page',
]);

function extractCandidateName(lines: string[]): string | null {
  const topLines = lines.slice(0, 6);
  for (const raw of topLines) {
    const cleaned = raw.replace(/[|•·,]+/g, ' ').replace(/\s+/g, ' ').trim();
    if (!cleaned || cleaned.length < 3 || cleaned.length > 48) continue;
    if (/@|http|www\.|linkedin|github|\d{5,}/i.test(cleaned)) continue;

    const words = cleaned.split(/\s+/);
    if (words.length < 2 || words.length > 4) continue;
    if (words.some((w) => IGNORE_NAME_WORDS.has(w.toLowerCase()))) continue;

    // Must look like alphabetic name parts (allow initials like "K." or hyphens/apostrophes)
    const looksLikeName = words.every((w) => /^[A-Za-z][A-Za-z.'-]*$/.test(w));
    if (looksLikeName) {
      return cleaned;
    }
  }
  return null;
}

function extractLocation(topBlock: string): string | null {
  // Match City, State / City, Country patterns (e.g., "Bengaluru, Karnataka", "Austin, TX", "Hyderabad, India")
  const patterns = [
    /\b([A-Z][a-zA-Z]+(?:\s+[A-Z][a-zA-Z]+){0,2},\s*(?:[A-Z]{2}|India|USA|United States|UK|United Kingdom|Canada|Germany|Singapore|Australia|Karnataka|Maharashtra|Tamil Nadu|Telangana|Delhi|Kerala|Gujarat|Rajasthan|Uttar Pradesh|West Bengal|Andhra Pradesh|California|Texas|New York|Washington|Illinois|Massachusetts|Florida|Georgia|Ontario))\b/,
    /\b(Bengaluru|Bangalore|Hyderabad|Chennai|Mumbai|Pune|Delhi|New Delhi|Noida|Gurgaon|Gurugram|Kolkata|Ahmedabad|Jaipur|Kochi|Coimbatore|Visakhapatnam|Vijayawada|San Francisco|Seattle|Austin|New York|Boston|Chicago|London|Toronto|Berlin|Singapore)\b/i,
  ];
  for (const re of patterns) {
    const match = topBlock.match(re);
    if (match) return match[1] || match[0];
  }
  return null;
}

export function validateContactAndLinks(text: string, lines: string[]): ContactValidationResult {
  const topBlock = lines.slice(0, 12).join('\n');

  // 1. Name
  const name = extractCandidateName(lines);

  // 2. Email
  const emailMatch = text.match(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/);
  const email = emailMatch ? emailMatch[0] : null;
  const emailFormatValid = email ? /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/.test(email) : false;
  const emailLocalPart = email ? email.split('@')[0].toLowerCase() : '';
  const isLikelyProfessionalEmail =
    Boolean(email && emailFormatValid) &&
    !UNPROFESSIONAL_EMAIL_TOKENS.some((t) => emailLocalPart.includes(t)) &&
    (emailLocalPart.match(/\d/g)?.length ?? 0) <= 5;

  // 3. Phone
  const phoneMatch = text.match(/(?:\+?\d{1,3}[\s.-]?)?(?:\(?\d{3,5}\)?[\s.-]?)?\d{3,5}[\s.-]?\d{4}/);
  const rawPhone = phoneMatch ? phoneMatch[0].trim() : null;
  const phoneDigits = rawPhone ? rawPhone.replace(/\D/g, '') : '';
  const phoneFormatValid = phoneDigits.length >= 10 && phoneDigits.length <= 15;
  const phone = rawPhone && phoneDigits.length >= 8 ? rawPhone : null;

  // 4. LinkedIn
  const linkedinMatch = text.match(/(?:https?:\/\/)?(?:www\.)?linkedin\.com\/(?:in|pub)\/[A-Za-z0-9\-_%]+\/?/i);
  const linkedinGeneric = !linkedinMatch ? text.match(/\blinkedin\.com\/[^\s,;)]+/i) : null;
  const linkedin = linkedinMatch ? linkedinMatch[0] : linkedinGeneric ? linkedinGeneric[0] : null;
  const linkedinFormatValid = Boolean(linkedinMatch);

  // 5. GitHub
  const githubMatch = text.match(/(?:https?:\/\/)?(?:www\.)?github\.com\/[A-Za-z0-9\-_.]+\/?/i);
  const github = githubMatch ? githubMatch[0] : null;
  const githubFormatValid = Boolean(
    github && /^(?:https?:\/\/)?(?:www\.)?github\.com\/[A-Za-z0-9](?:[A-Za-z0-9-]{0,37}[A-Za-z0-9])?\/?/i.test(github)
  );

  // 6. Portfolio / personal website
  const urlMatches = text.match(/(?:https?:\/\/)?(?:www\.)?[A-Za-z0-9-]+\.[A-Za-z]{2,}(?:\/[^\s,;)]*)?/gi) || [];
  const excludedDomains = [
    'linkedin.com',
    'github.com',
    'gmail.com',
    'yahoo.com',
    'outlook.com',
    'hotmail.com',
    'icloud.com',
    'protonmail.com',
    'coursera.org',
    'udemy.com',
    'edx.org',
    'leetcode.com',
    'hackerrank.com',
    'codechef.com',
    'codeforces.com',
    'kaggle.com',
    'medium.com',
  ];
  const portfolio =
    urlMatches.find((u) => {
      const lower = u.toLowerCase();
      if (lower.includes('@')) return false;
      if (/\.(pdf|docx|doc|png|jpg|jpeg|zip)$/i.test(lower)) return false;
      if (excludedDomains.some((d) => lower.includes(d))) return false;
      // Avoid matching abbreviations like "Node.js", "Next.js", "React.js"
      if (/\.(js|ts|py|cpp|java|net|io)$/i.test(lower) && !lower.startsWith('http') && !lower.includes('/')) {
        if (!lower.endsWith('.io')) return false;
      }
      return /^(https?:\/\/|www\.|[a-z0-9-]+\.(dev|io|me|app|tech|xyz|com|org|in|co|site|portfolio)(\/|$))/i.test(u);
    }) ?? null;
  const portfolioFormatValid = Boolean(portfolio && /^(?:https?:\/\/)?(?:www\.)?[A-Za-z0-9-]+\.[A-Za-z]{2,}/i.test(portfolio));

  // 7. Location
  const location = extractLocation(topBlock);

  const fields: ContactFieldCheck[] = [
    {
      field: 'name',
      label: 'Full Name',
      value: name,
      present: Boolean(name),
      formatValid: Boolean(name),
      availabilityChecked: false,
      verificationNote: name
        ? 'Identified from the header lines of the resume.'
        : 'Could not confidently identify a full name at the top of the document.',
    },
    {
      field: 'email',
      label: 'Email Address',
      value: email,
      present: Boolean(email),
      formatValid: emailFormatValid,
      availabilityChecked: false,
      verificationNote: email
        ? emailFormatValid
          ? isLikelyProfessionalEmail
            ? 'Format check passed (professional appearance). Mailbox deliverability is not checked.'
            : 'Valid syntax, though consider using a more formal name-based email address.'
          : 'Email format appears malformed.'
        : 'No email address detected.',
    },
    {
      field: 'phone',
      label: 'Phone Number',
      value: phone,
      present: Boolean(phone),
      formatValid: phoneFormatValid,
      availabilityChecked: false,
      verificationNote: phone
        ? phoneFormatValid
          ? 'Format check passed (10–15 digits). Reachability is not checked.'
          : 'Detected number has an unusual digit count; verify country code and formatting.'
        : 'No phone number detected.',
    },
    {
      field: 'linkedin',
      label: 'LinkedIn Profile',
      value: linkedin,
      present: Boolean(linkedin),
      formatValid: linkedinFormatValid,
      availabilityChecked: false,
      verificationNote: linkedin
        ? linkedinFormatValid
          ? 'URL format check passed only. Live link availability was NOT verified over HTTP.'
          : 'URL detected, but expected standard linkedin.com/in/<username> format. Live link availability NOT verified.'
        : 'No LinkedIn URL detected (recommended for professional networking).',
    },
    {
      field: 'github',
      label: 'GitHub Profile',
      value: github,
      present: Boolean(github),
      formatValid: githubFormatValid,
      availabilityChecked: false,
      verificationNote: github
        ? githubFormatValid
          ? 'URL format check passed only. Live link availability was NOT verified over HTTP.'
          : 'GitHub URL format looks incomplete. Live link availability NOT verified.'
        : 'No GitHub URL detected (recommended for software/technical roles; optional otherwise).',
    },
    {
      field: 'portfolio',
      label: 'Portfolio / Website',
      value: portfolio,
      present: Boolean(portfolio),
      formatValid: portfolioFormatValid,
      availabilityChecked: false,
      verificationNote: portfolio
        ? 'URL format check passed only. Live link availability was NOT verified over HTTP.'
        : 'Optional personal website or portfolio link not found.',
    },
    {
      field: 'location',
      label: 'City / State',
      value: location,
      present: Boolean(location),
      formatValid: Boolean(location),
      availabilityChecked: false,
      verificationNote: location
        ? 'Location identified from resume header.'
        : 'City and State not detected in header (full street address is not required).',
    },
  ];

  return {
    fields,
    foundCount: fields.filter((f) => f.present).length,
    validFormatCount: fields.filter((f) => f.formatValid).length,
    isLikelyProfessionalEmail,
  };
}

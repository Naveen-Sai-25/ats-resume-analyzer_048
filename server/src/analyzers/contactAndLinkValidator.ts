import dns from 'node:dns/promises';
import net from 'node:net';
import type {
  ContactFieldCheck,
  ContactValidationResult,
  HyperlinkCheck,
  HyperlinkCheckStatus,
} from '../../../shared/types.js';

const UNPROFESSIONAL_EMAIL_TOKENS = [
  'coolboy', 'cutegirl', 'gamer', 'killer', 'rockstar', 'sexy',
  'princess', 'devil', 'angel', 'darklord', 'noob', 'proplayer',
  'swag', 'hotboy', 'hotgirl',
];

const IGNORE_NAME_WORDS = new Set([
  'resume', 'curriculum', 'vitae', 'cv', 'profile', 'summary',
  'contact', 'email', 'phone', 'mobile', 'address', 'objective',
  'skills', 'education', 'experience', 'projects', 'linkedin',
  'github', 'portfolio', 'page', 'location',
]);

const KNOWN_CITIES_RE =
  /\b(Bengaluru|Bangalore|Hyderabad|Secunderabad|Chennai|Mumbai|Navi Mumbai|Thane|Pune|Delhi|New Delhi|Noida|Greater Noida|Gurgaon|Gurugram|Ghaziabad|Faridabad|Kolkata|Ahmedabad|Gandhinagar|Surat|Vadodara|Rajkot|Jaipur|Udaipur|Jodhpur|Kochi|Ernakulam|Thiruvananthapuram|Trivandrum|Kozhikode|Coimbatore|Madurai|Trichy|Tiruchirappalli|Salem|Vellore|Visakhapatnam|Vizag|Vijayawada|Guntur|Nellore|Tirupati|Kakinada|Rajahmundry|Warangal|Kurnool|Nagpur|Indore|Bhopal|Lucknow|Kanpur|Agra|Varanasi|Patna|Ranchi|Bhubaneswar|Cuttack|Chandigarh|Mohali|Ludhiana|Amritsar|Dehradun|Mysuru|Mysore|Mangaluru|Mangalore|Hubballi|Belagavi|Guwahati|Raipur|Goa|Panaji|San Francisco|San Jose|Los Angeles|San Diego|Seattle|Portland|Austin|Dallas|Houston|San Antonio|New York|NYC|Brooklyn|Boston|Cambridge|Chicago|Denver|Boulder|Atlanta|Miami|Orlando|Tampa|Washington|Arlington|Raleigh|Charlotte|Phoenix|Salt Lake City|Minneapolis|Detroit|Philadelphia|Pittsburgh|London|Manchester|Birmingham|Edinburgh|Dublin|Toronto|Vancouver|Montreal|Ottawa|Waterloo|Calgary|Berlin|Munich|Frankfurt|Hamburg|Amsterdam|Paris|Zurich|Stockholm|Singapore|Tokyo|Seoul|Sydney|Melbourne|Brisbane|Dubai|Abu Dhabi|Doha|Riyadh)\b/i;

const KNOWN_REGIONS_RE =
  /\b(Andhra Pradesh|Arunachal Pradesh|Assam|Bihar|Chhattisgarh|Goa|Gujarat|Haryana|Himachal Pradesh|Jharkhand|Karnataka|Kerala|Madhya Pradesh|Maharashtra|Manipur|Meghalaya|Mizoram|Nagaland|Odisha|Orissa|Punjab|Rajasthan|Sikkim|Tamil Nadu|Telangana|Tripura|Uttar Pradesh|Uttarakhand|West Bengal|Delhi|NCR|Puducherry|Chandigarh|India|USA|U\.S\.A\.?|United States|UK|U\.K\.?|United Kingdom|England|Scotland|Canada|Ontario|Quebec|British Columbia|Alberta|Germany|France|Netherlands|Ireland|Switzerland|Sweden|Singapore|Australia|New Zealand|UAE|Japan|South Korea|Alabama|Alaska|Arizona|Arkansas|California|Colorado|Connecticut|Delaware|Florida|Georgia|Hawaii|Idaho|Illinois|Indiana|Iowa|Kansas|Kentucky|Louisiana|Maine|Maryland|Massachusetts|Michigan|Minnesota|Mississippi|Missouri|Montana|Nebraska|Nevada|New Hampshire|New Jersey|New Mexico|New York|North Carolina|North Dakota|Ohio|Oklahoma|Oregon|Pennsylvania|Rhode Island|South Carolina|South Dakota|Tennessee|Texas|Utah|Vermont|Virginia|Washington|West Virginia|Wisconsin|Wyoming)\b/i;

const US_STATE_ABBR_SET = new Set([
  'AL', 'AK', 'AZ', 'AR', 'CA', 'CO', 'CT', 'DE', 'FL', 'GA',
  'HI', 'ID', 'IL', 'IN', 'IA', 'KS', 'KY', 'LA', 'ME', 'MD',
  'MA', 'MI', 'MN', 'MS', 'MO', 'MT', 'NE', 'NV', 'NH', 'NJ',
  'NM', 'NY', 'NC', 'ND', 'OH', 'OK', 'OR', 'PA', 'RI', 'SC',
  'SD', 'TN', 'TX', 'UT', 'VT', 'VA', 'WA', 'WV', 'WI', 'WY',
  'DC', 'AP', 'TS', 'TN', 'KA', 'MH', 'DL', 'UP', 'WB', 'GJ',
  'RJ', 'KL', 'MP', 'PB', 'HR', 'OD', 'BR', 'UK', 'US', 'ON',
  'BC', 'AB', 'QC', 'IN',
]);

const SOCIAL_NON_PORTFOLIO_DOMAINS = [
  'linkedin.com', 'github.com', 'gmail.com', 'yahoo.com', 'outlook.com',
  'hotmail.com', 'icloud.com', 'protonmail.com', 'coursera.org', 'udemy.com',
  'edx.org', 'leetcode.com', 'hackerrank.com', 'codechef.com', 'codeforces.com',
  'kaggle.com', 'medium.com', 'credly.com', 'youtube.com', 'youtu.be',
  'twitter.com', 'x.com', 'instagram.com', 'facebook.com', 'drive.google.com',
  'docs.google.com', 'figma.com', 'notion.so', 'w3.org', 'schema.org',
];

function extractCandidateName(lines: string[]): string | null {
  const topLines = lines.slice(0, 6);
  for (const raw of topLines) {
    const cleaned = raw.replace(/[|•·,]+/g, ' ').replace(/\s+/g, ' ').trim();
    if (!cleaned || cleaned.length < 3 || cleaned.length > 48) continue;
    if (/@|http|www\.|linkedin|github|\d{5,}/i.test(cleaned)) continue;

    const words = cleaned.split(/\s+/);
    if (words.length < 2 || words.length > 4) continue;
    if (words.some((w) => IGNORE_NAME_WORDS.has(w.toLowerCase()))) continue;

    const looksLikeName = words.every((w) => /^[A-Za-z][A-Za-z.'-]*$/.test(w));
    if (looksLikeName) return cleaned;
  }
  return null;
}

function stripPhoneNumbers(block: string): string {
  // Remove phone-like sequences so digits inside phone numbers are never mistaken for ZIP/PIN codes
  return block.replace(/(?:\+?\d{1,3}[\s.-]?)?(?:\(?\d{3,5}\)?[\s.-]?)?\d{3,5}[\s.-]?\d{4}/g, ' ');
}

function extractLocation(lines: string[]): { value: string | null; kind: 'full' | 'partial' | null } {
  const headerLines = lines.slice(0, 15);
  const headerBlock = headerLines.join('\n');
  const headerNoPhones = stripPhoneNumbers(headerBlock);

  // 1. Explicit label (e.g., "Location: Hyderabad" or "Address: 524001" or "Based in Austin, TX")
  const labeledLines = lines.slice(0, 25);
  for (const line of labeledLines) {
    const labelMatch = line.match(
      /\b(?:location|address|city|based\s+in|currently\s+in|residing\s+in)\s*[:\-–]\s*([^|•;\n]{2,60})/i
    );
    if (labelMatch) {
      const val = labelMatch[1].trim().replace(/[,.\s]+$/, '');
      if (val.length >= 2 && !/@|http|www\./i.test(val)) {
        const isFull = /,/.test(val) && /\d{5,6}/.test(val);
        return { value: val, kind: isFull ? 'full' : 'partial' };
      }
    }
  }

  // 2. City, State/Country + optional PIN/ZIP (e.g., "Nellore, AP 524001", "Austin, TX 78701")
  const cityStateZip = headerNoPhones.match(
    /\b([A-Z][a-zA-Z]+(?:\s+[A-Z][a-zA-Z]+){0,2},\s*[A-Za-z. ]{2,22}(?:[-–,\s]+\d{5,6}(?:-\d{4})?)?)\b/
  );
  if (cityStateZip) {
    const candidate = cityStateZip[1].trim().replace(/[,\s]+$/, '');
    const parts = candidate.split(',').map((p) => p.trim());
    const regionPart = (parts[1] || '').replace(/[-–\s]*\d{5,6}(?:-\d{4})?$/, '').trim();
    if (
      parts.length >= 2 &&
      !IGNORE_NAME_WORDS.has(parts[0].toLowerCase()) &&
      (KNOWN_REGIONS_RE.test(regionPart) || US_STATE_ABBR_SET.has(regionPart.toUpperCase()))
    ) {
      return { value: candidate, kind: /\d{5,6}/.test(candidate) ? 'full' : 'partial' };
    }
  }

  // 3. City + PIN/ZIP (e.g., "Hyderabad - 500081", "Seattle 98101")
  const cityPin = headerNoPhones.match(
    /\b([A-Z][a-zA-Z]+(?:\s+[A-Z][a-zA-Z]+)?\s*[-–,]?\s*(?:[1-9]\d{5}|\d{5}(?:-\d{4})?|[A-Z]{1,2}\d[A-Z\d]?\s*\d[A-Z]{2}))\b/
  );
  if (cityPin) {
    const candidate = cityPin[1].trim();
    const firstWord = candidate.split(/[\s,\-–]/)[0].toLowerCase();
    if (!IGNORE_NAME_WORDS.has(firstWord)) {
      return { value: candidate, kind: 'partial' };
    }
  }

  // 4. Known city anywhere in header
  const cityMatch = headerNoPhones.match(KNOWN_CITIES_RE);
  if (cityMatch) {
    return { value: cityMatch[0].trim(), kind: 'partial' };
  }

  // 5. Known state / country in header (partial location)
  const regionMatch = headerNoPhones.match(KNOWN_REGIONS_RE);
  if (regionMatch) {
    return { value: regionMatch[0].trim(), kind: 'partial' };
  }

  // 6. Standalone Indian 6-digit PIN code (starts 1–8)
  const inPin = headerNoPhones.match(/\b([1-8]\d{5})\b/);
  if (inPin) {
    return { value: inPin[1], kind: 'partial' };
  }

  // 7. Standalone US ZIP code (e.g., 94105 or 10001-1234)
  const usZip = headerNoPhones.match(/\b(\d{5}-\d{4}|\d{5})\b/);
  if (usZip) {
    const num = Number(usZip[1].slice(0, 5));
    // Avoid matching weird numeric IDs starting with 00000
    if (num >= 501 && num <= 99950) {
      return { value: usZip[1], kind: 'partial' };
    }
  }

  // 8. Standalone UK / Canadian postal code
  const intlPostal = headerNoPhones.match(
    /\b([A-Z]{1,2}\d[A-Z\d]?\s*\d[A-Z]{2}|[ABCEGHJ-NPRSTVXY]\d[ABCEGHJ-NPRSTV-Z]\s*\d[ABCEGHJ-NPRSTV-Z]\d)\b/i
  );
  if (intlPostal) {
    return { value: intlPostal[1].toUpperCase(), kind: 'partial' };
  }

  return { value: null, kind: null };
}

function normalizeUrl(raw: string): string | null {
  const cleaned = raw.trim().replace(/[.,;)>\]"'|]+$/g, '');
  if (!cleaned || cleaned.includes('@')) return null;
  if (/^mailto:|^tel:|^javascript:|^#/i.test(cleaned)) return null;
  if (/\.(pdf|docx|doc|png|jpg|jpeg|gif|svg|zip|rar)$/i.test(cleaned)) return null;
  // Avoid false positives on tech names like "Node.js", "Next.js", "React.js", "Vue.js", "Express.js"
  if (/\.(js|ts|jsx|tsx|py|cpp|java|cs|rb|go|rs|php|css|html|json|xml|yml|yaml|md)$/i.test(cleaned) &&
      !/^https?:\/\//i.test(cleaned) &&
      !cleaned.includes('/')) {
    return null;
  }

  const withProtocol = /^https?:\/\//i.test(cleaned) ? cleaned : `https://${cleaned}`;
  try {
    const parsed = new URL(withProtocol);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    if (!parsed.hostname.includes('.') || parsed.hostname.length < 4) return null;
    const tld = parsed.hostname.split('.').pop() || '';
    if (!/^[a-z]{2,24}$/i.test(tld)) return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

function collectTextUrls(text: string): string[] {
  // Strip email addresses first so domains like "example.com" inside "name@example.com" aren't treated as website links
  const withoutEmails = text.replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, ' ');
  const matches =
    withoutEmails.match(/(?:https?:\/\/[^\s<>"')\]]+|(?:www\.)?[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+(?:\/[^\s<>"')\],;]*)?)/gi) || [];
  const results = new Set<string>();
  for (const m of matches) {
    // Only treat bare domains (without http/www) as URLs if they use a real web TLD or path
    if (!/^https?:\/\//i.test(m) && !/^www\./i.test(m)) {
      if (!/(linkedin\.com|github\.com|gitlab\.com|vercel\.app|netlify\.app|github\.io|medium\.com|leetcode\.com|hackerrank\.com|codechef\.com|codeforces\.com|kaggle\.com|credly\.com|behance\.net|dribbble\.com|render\.com|railway\.app|herokuapp\.com|linktr\.ee|\.(dev|io|me|app|tech|xyz|site|portfolio|online|live|com|org|in|co|net|edu|ai))(\/|$)/i.test(m)) {
        continue;
      }
      // Require either a path or one of the clear personal/web TLDs
      if (/\.(net|in|co|ai)$/i.test(m) && !m.includes('/')) continue;
    }
    const norm = normalizeUrl(m);
    if (norm) results.add(norm);
  }
  return Array.from(results);
}

function isPrivateOrBlockedIp(ip: string): boolean {
  if (net.isIPv4(ip)) {
    const parts = ip.split('.').map(Number);
    if (parts[0] === 10) return true;
    if (parts[0] === 127) return true;
    if (parts[0] === 0) return true;
    if (parts[0] === 169 && parts[1] === 254) return true;
    if (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31) return true;
    if (parts[0] === 192 && parts[1] === 168) return true;
    if (parts[0] === 100 && parts[1] >= 64 && parts[1] <= 127) return true;
    return false;
  }
  if (net.isIPv6(ip)) {
    const lower = ip.toLowerCase();
    if (lower === '::1' || lower === '::') return true;
    if (lower.startsWith('fc') || lower.startsWith('fd')) return true;
    if (lower.startsWith('fe80:')) return true;
    if (lower.startsWith('::ffff:')) {
      const v4 = lower.slice(7);
      if (net.isIPv4(v4)) return isPrivateOrBlockedIp(v4);
    }
    return false;
  }
  return true;
}

async function isSafePublicHost(hostname: string): Promise<{ safe: boolean; reason?: string }> {
  const lower = hostname.toLowerCase();
  if (
    lower === 'localhost' ||
    lower.endsWith('.localhost') ||
    lower.endsWith('.local') ||
    lower.endsWith('.internal')
  ) {
    return { safe: false, reason: 'Local or private link cannot be checked.' };
  }
  if (net.isIP(lower)) {
    return isPrivateOrBlockedIp(lower)
      ? { safe: false, reason: 'Private IP address cannot be checked.' }
      : { safe: true };
  }
  try {
    const records = await dns.lookup(hostname, { all: true });
    if (records.length === 0) {
      return { safe: false, reason: 'Domain name does not resolve.' };
    }
    if (records.some((r) => isPrivateOrBlockedIp(r.address))) {
      return { safe: false, reason: 'Resolves to a private network address.' };
    }
    return { safe: true };
  } catch (err) {
    const code = (err as { code?: string })?.code || '';
    if (code === 'ENOTFOUND' || code === 'EAI_NONAME') {
      return { safe: false, reason: 'Domain not found (invalid or expired link).' };
    }
    return { safe: false, reason: 'Could not look up domain name.' };
  }
}

async function checkSingleUrl(
  rawUrl: string,
  source: HyperlinkCheck['source']
): Promise<HyperlinkCheck> {
  const normalizedUrl = normalizeUrl(rawUrl);
  if (!normalizedUrl) {
    return {
      url: rawUrl,
      normalizedUrl: rawUrl,
      source,
      status: 'invalid',
      httpStatus: null,
      message: 'Link format is invalid.',
    };
  }

  let parsed: URL;
  try {
    parsed = new URL(normalizedUrl);
  } catch {
    return {
      url: rawUrl,
      normalizedUrl,
      source,
      status: 'invalid',
      httpStatus: null,
      message: 'Link format is invalid.',
    };
  }

  const hostCheck = await isSafePublicHost(parsed.hostname);
  if (!hostCheck.safe) {
    const isDnsNotFound = /Domain not found|does not resolve/i.test(hostCheck.reason || '');
    return {
      url: rawUrl,
      normalizedUrl,
      source,
      status: isDnsNotFound ? 'invalid' : 'unreachable',
      httpStatus: null,
      message: hostCheck.reason || 'Domain could not be verified.',
    };
  }

  const doRequest = async (method: 'HEAD' | 'GET') => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4500);
    try {
      const resp = await fetch(normalizedUrl, {
        method,
        redirect: 'follow',
        signal: controller.signal,
        headers: {
          'User-Agent': 'Mozilla/5.0 (compatible; ATSResumeAnalyzerLinkCheck/1.0)',
          Accept: 'text/html,application/xhtml+xml,*/*;q=0.8',
        },
      });
      return resp.status;
    } finally {
      clearTimeout(timer);
    }
  };

  try {
    let status = await doRequest('HEAD');
    // Fallback to GET if HEAD is unsupported or blocked
    if (status === 405 || status === 501 || status === 403 || status === 400) {
      status = await doRequest('GET');
    }

    if (status >= 200 && status < 400) {
      return {
        url: rawUrl,
        normalizedUrl,
        source,
        status: 'reachable',
        httpStatus: status,
        message: `Reachable (HTTP ${status}).`,
      };
    }
    if (status === 404 || status === 410) {
      return {
        url: rawUrl,
        normalizedUrl,
        source,
        status: 'invalid',
        httpStatus: status,
        message: `Broken or missing page (HTTP ${status}).`,
      };
    }
    if (status === 401 || status === 403 || status === 429 || status === 999) {
      return {
        url: rawUrl,
        normalizedUrl,
        source,
        status: 'restricted',
        httpStatus: status,
        message: parsed.hostname.includes('linkedin.com')
          ? 'Valid link format — LinkedIn restricts automated checks.'
          : `Site restricts automated checks (HTTP ${status}). Verify manually in your browser.`,
      };
    }
    return {
      url: rawUrl,
      normalizedUrl,
      source,
      status: 'unreachable',
      httpStatus: status,
      message: `Server returned HTTP ${status}.`,
    };
  } catch (err) {
    const isAbort = err instanceof Error && err.name === 'AbortError';
    return {
      url: rawUrl,
      normalizedUrl,
      source,
      status: 'unreachable',
      httpStatus: null,
      message: isAbort
        ? 'Timed out while checking this link.'
        : 'Could not connect to this link right now.',
    };
  }
}

function buildLinkNote(
  label: string,
  formatValid: boolean,
  check?: HyperlinkCheck,
  missingMsg?: string
): string {
  if (!check) {
    return missingMsg || `No ${label} link found.`;
  }
  if (!formatValid) {
    return `Link found, but the format looks incomplete. ${check.message}`;
  }
  return check.message;
}

export function validateContactAndLinks(
  text: string,
  lines: string[],
  extractedLinks: string[] = []
): ContactValidationResult {
  const name = extractCandidateName(lines);

  // Email
  const emailMatch = text.match(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/);
  const email = emailMatch ? emailMatch[0] : null;
  const emailFormatValid = email ? /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/.test(email) : false;
  const emailLocalPart = email ? email.split('@')[0].toLowerCase() : '';
  const isLikelyProfessionalEmail =
    Boolean(email && emailFormatValid) &&
    !UNPROFESSIONAL_EMAIL_TOKENS.some((t) => emailLocalPart.includes(t)) &&
    (emailLocalPart.match(/\d/g)?.length ?? 0) <= 5;

  // Phone
  const phoneMatch = text.match(/(?:\+?\d{1,3}[\s.-]?)?(?:\(?\d{3,5}\)?[\s.-]?)?\d{3,5}[\s.-]?\d{4}/);
  const rawPhone = phoneMatch ? phoneMatch[0].trim() : null;
  const phoneDigits = rawPhone ? rawPhone.replace(/\D/g, '') : '';
  const phoneFormatValid = phoneDigits.length >= 10 && phoneDigits.length <= 15;
  const phone = rawPhone && phoneDigits.length >= 8 ? rawPhone : null;

  // Combine embedded hyperlinks (from PDF/DOCX annotations) + visible text URLs
  const textUrls = collectTextUrls(text);
  const sourceMap = new Map<string, HyperlinkCheck['source']>();
  for (const u of extractedLinks) {
    const norm = normalizeUrl(u);
    if (norm) sourceMap.set(norm, 'embedded');
  }
  for (const u of textUrls) {
    const norm = normalizeUrl(u);
    if (!norm) continue;
    sourceMap.set(norm, sourceMap.has(norm) ? 'both' : 'text');
  }
  const allUrls = Array.from(sourceMap.keys());

  // LinkedIn (check BOTH embedded links & text!)
  const linkedinFromUrls =
    allUrls.find((u) => /linkedin\.com\/(?:in|pub)\/[A-Za-z0-9\-_%]+/i.test(u)) ||
    allUrls.find((u) => /linkedin\.com\//i.test(u)) ||
    null;
  const linkedin = linkedinFromUrls;
  const linkedinFormatValid = Boolean(
    linkedin && /linkedin\.com\/(?:in|pub)\/[A-Za-z0-9\-_%]+/i.test(linkedin)
  );

  // GitHub (check BOTH embedded links & text!)
  const github =
    allUrls.find((u) => /^https?:\/\/(?:www\.)?github\.com\/[A-Za-z0-9](?:[A-Za-z0-9-]{0,37}[A-Za-z0-9])?(?:\/|$)/i.test(u)) ||
    allUrls.find((u) => /github\.com\//i.test(u)) ||
    null;
  const githubFormatValid = Boolean(
    github && /^https?:\/\/(?:www\.)?github\.com\/[A-Za-z0-9](?:[A-Za-z0-9-]{0,37}[A-Za-z0-9])?(?:\/|$)/i.test(github)
  );

  // Portfolio / Personal Website
  const portfolio =
    allUrls.find((u) => {
      try {
        const host = new URL(u).hostname.toLowerCase();
        return !SOCIAL_NON_PORTFOLIO_DOMAINS.some((d) => host === d || host.endsWith(`.${d}`));
      } catch {
        return false;
      }
    }) || null;
  const portfolioFormatValid = Boolean(portfolio);

  // Partial or full location
  const locationInfo = extractLocation(lines);

  const hyperlinks: HyperlinkCheck[] = allUrls.map((u) => ({
    url: u,
    normalizedUrl: u,
    source: sourceMap.get(u) || 'text',
    status: 'reachable' as HyperlinkCheckStatus,
    httpStatus: null,
    message: 'Format check passed (live reachability not checked).',
  }));

  const fields: ContactFieldCheck[] = [
    {
      field: 'name',
      label: 'Full Name',
      value: name,
      present: Boolean(name),
      formatValid: Boolean(name),
      availabilityChecked: false,
      verificationNote: name
        ? 'Found at the top of your resume.'
        : 'Could not clearly spot your full name in the top lines.',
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
            ? 'Looks valid and professional.'
            : 'Valid format—consider using a simple name-based email address.'
          : 'Email address format looks incomplete or invalid.'
        : 'No email address found.',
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
          ? 'Phone number format looks valid (10–15 digits).'
          : 'Digit count looks unusual—double-check your country code and number.'
        : 'No phone number found.',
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
          ? 'LinkedIn link found (format looks good).'
          : 'LinkedIn link found, though expected linkedin.com/in/<username> format.'
        : 'No LinkedIn link detected (clickable or plain text).',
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
          ? 'GitHub link found (format looks good).'
          : 'GitHub link format looks incomplete.'
        : 'No GitHub link detected (optional unless applying for technical roles).',
    },
    {
      field: 'portfolio',
      label: 'Portfolio / Website',
      value: portfolio,
      present: Boolean(portfolio),
      formatValid: portfolioFormatValid,
      availabilityChecked: false,
      verificationNote: portfolio
        ? 'Portfolio or personal website link found.'
        : 'No personal website link found (optional).',
    },
    {
      field: 'location',
      label: 'Location (City / State / ZIP)',
      value: locationInfo.value,
      present: Boolean(locationInfo.value),
      formatValid: Boolean(locationInfo.value),
      availabilityChecked: false,
      verificationNote: locationInfo.value
        ? locationInfo.kind === 'partial'
          ? 'Partial location accepted (city, state, country, or postal/ZIP code)—no full street address needed.'
          : 'Location detected from your resume.'
        : 'No location found. A city, state, or ZIP/postal code is enough—a full address is not needed.',
    },
  ];

  return {
    fields,
    hyperlinks,
    foundCount: fields.filter((f) => f.present).length,
    validFormatCount: fields.filter((f) => f.formatValid).length,
    isLikelyProfessionalEmail,
  };
}

export async function validateContactAndLinksWithReachability(
  text: string,
  lines: string[],
  extractedLinks: string[] = []
): Promise<ContactValidationResult> {
  const base = validateContactAndLinks(text, lines, extractedLinks);
  const toCheck = base.hyperlinks.slice(0, 10);

  if (toCheck.length === 0) {
    return base;
  }

  const checked = await Promise.all(
    toCheck.map((item) => checkSingleUrl(item.url, item.source))
  );
  const byUrl = new Map<string, HyperlinkCheck>();
  for (const c of checked) {
    byUrl.set(c.normalizedUrl, c);
  }

  const mergedHyperlinks: HyperlinkCheck[] = base.hyperlinks.map((item) => {
    const live = byUrl.get(item.normalizedUrl);
    return (
      live || {
        ...item,
        message: 'Format looks valid (skipped live check—link cap of 10 reached).',
      }
    );
  });

  const updatedFields: ContactFieldCheck[] = base.fields.map((field) => {
    if ((field.field === 'linkedin' || field.field === 'github' || field.field === 'portfolio') && field.value) {
      const check = byUrl.get(field.value);
      if (check) {
        return {
          ...field,
          availabilityChecked: true,
          reachabilityStatus: check.status,
          httpStatus: check.httpStatus,
          verificationNote: buildLinkNote(field.label, field.formatValid, check),
        };
      }
    }
    return field;
  });

  return {
    ...base,
    fields: updatedFields,
    hyperlinks: mergedHyperlinks,
  };
}

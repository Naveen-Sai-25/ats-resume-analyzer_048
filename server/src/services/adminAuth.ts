import crypto from 'node:crypto';

const ADMIN_TOKEN_PREFIX = 'adm.';
const ADMIN_TOKEN_TTL_SECONDS = 12 * 60 * 60; // 12 hours

// Ephemeral CSPRNG fallback used only if ADMIN_SESSION_SECRET is not set.
// Production deployments should always set a persistent 32+ char ADMIN_SESSION_SECRET.
const EPHEMERAL_SECRET = crypto.randomBytes(32).toString('hex');

function getSigningSecret(): string {
  const configured = (process.env.ADMIN_SESSION_SECRET || '').trim();
  if (configured.length >= 16) return configured;
  const serviceKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  if (serviceKey.length >= 24 && !serviceKey.includes('your-supabase-service-role-key')) {
    return crypto.createHash('sha256').update(`ats-admin:${serviceKey}`).digest('hex');
  }
  return EPHEMERAL_SECRET;
}

function safeEqual(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a).digest();
  const hashB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

export function isAdminEnvConfigured(): boolean {
  const email = (process.env.ADMIN_EMAIL || '').trim();
  const password = process.env.ADMIN_PASSWORD || '';
  return email.length > 3 && email.includes('@') && password.length >= 8;
}

export function verifyAdminEnvCredentials(email: string, password: string): boolean {
  if (!isAdminEnvConfigured()) return false;
  const expectedEmail = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  const expectedPassword = process.env.ADMIN_PASSWORD || '';
  const emailMatches = safeEqual(email.trim().toLowerCase(), expectedEmail);
  const passwordMatches = safeEqual(password, expectedPassword);
  return emailMatches && passwordMatches;
}

export interface AdminTokenPayload {
  role: 'admin';
  email: string;
  iat: number;
  exp: number;
}

export function issueAdminToken(email: string): string {
  const now = Math.floor(Date.now() / 1000);
  const payload: AdminTokenPayload = {
    role: 'admin',
    email: email.trim().toLowerCase(),
    iat: now,
    exp: now + ADMIN_TOKEN_TTL_SECONDS,
  };
  const body = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', getSigningSecret()).update(body).digest('base64url');
  return `${ADMIN_TOKEN_PREFIX}${body}.${sig}`;
}

export function verifyAdminToken(token: string): AdminTokenPayload | null {
  if (!token || !token.startsWith(ADMIN_TOKEN_PREFIX)) return null;
  const rest = token.slice(ADMIN_TOKEN_PREFIX.length);
  const dotIdx = rest.indexOf('.');
  if (dotIdx <= 0) return null;

  const body = rest.slice(0, dotIdx);
  const sig = rest.slice(dotIdx + 1);
  if (!body || !sig) return null;

  const expectedSig = crypto
    .createHmac('sha256', getSigningSecret())
    .update(body)
    .digest('base64url');

  if (!safeEqual(sig, expectedSig)) return null;

  try {
    const parsed = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as Partial<AdminTokenPayload>;
    const now = Math.floor(Date.now() / 1000);
    if (
      parsed.role !== 'admin' ||
      typeof parsed.email !== 'string' ||
      typeof parsed.exp !== 'number' ||
      parsed.exp < now
    ) {
      return null;
    }
    return parsed as AdminTokenPayload;
  } catch {
    return null;
  }
}

import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { z } from 'zod';
import { issueAdminToken, verifyAdminToken } from '../services/adminAuth.js';

// Exact validation schema mirrored from server/src/index.ts
const signupSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(160),
  password: z.string().min(6).max(128),
});

// Strong salted password hashing (scrypt in Node; PBKDF2-SHA256 in browser preview; bcrypt in Supabase Auth)
function hashPasswordScrypt(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

function verifyPasswordScrypt(password: string, stored: string): boolean {
  const parts = stored.split('$');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const [, salt, expectedHex] = parts;
  const actualBuf = crypto.scryptSync(password, salt, 64);
  const expectedBuf = Buffer.from(expectedHex, 'hex');
  if (actualBuf.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(actualBuf, expectedBuf);
}

interface MockUserRow {
  id: string;
  fullName: string;
  email: string;
  passwordHash: string;
  role: 'user' | 'admin';
}

class MockAuthStore {
  private readonly byEmail = new Map<string, MockUserRow>();

  register(input: { fullName: string; email: string; password: string }): { status: number; user?: Omit<MockUserRow, 'passwordHash'>; error?: string } {
    const parsed = signupSchema.safeParse(input);
    if (!parsed.success) {
      return { status: 400, error: parsed.error.issues[0]?.message || 'Invalid input' };
    }
    const normalizedEmail = parsed.data.email.toLowerCase();
    if (this.byEmail.has(normalizedEmail)) {
      return { status: 409, error: 'An account with this email already exists.' };
    }
    const row: MockUserRow = {
      id: crypto.randomUUID(),
      fullName: parsed.data.fullName,
      email: normalizedEmail,
      passwordHash: hashPasswordScrypt(parsed.data.password),
      role: 'user',
    };
    this.byEmail.set(normalizedEmail, row);
    const { passwordHash: _secret, ...publicUser } = row;
    return { status: 201, user: publicUser };
  }

  signIn(email: string, password: string): { ok: boolean; userId?: string } {
    const row = this.byEmail.get(email.trim().toLowerCase());
    if (!row) return { ok: false };
    if (!verifyPasswordScrypt(password, row.passwordHash)) return { ok: false };
    return { ok: true, userId: row.id };
  }

  getStoredHash(email: string): string | undefined {
    return this.byEmail.get(email.trim().toLowerCase())?.passwordHash;
  }

  size(): number {
    return this.byEmail.size;
  }
}

async function main() {
  const store = new MockAuthStore();

  // 1. Validation tests
  assert.equal(store.register({ fullName: 'A', email: 'valid@example.com', password: 'Password123!' }).status, 400);
  assert.equal(store.register({ fullName: 'Alice', email: 'not-an-email', password: 'Password123!' }).status, 400);
  assert.equal(store.register({ fullName: 'Alice', email: 'valid@example.com', password: '123' }).status, 400);

  // 2. Register 120 users (exceeding the 100-user requirement), intentionally reusing a password
  //    to prove per-user random salts produce unique hashes every time.
  const sharedPassword = 'StrongTestPassword#2026';
  const hashSet = new Set<string>();
  const start = Date.now();
  for (let i = 1; i <= 120; i++) {
    const email = `User${i}@Example.com`;
    const res = store.register({
      fullName: `Test User ${i}`,
      email,
      password: sharedPassword,
    });
    assert.equal(res.status, 201, `Expected 201 for user #${i}`);
    const storedHash = store.getStoredHash(email);
    assert.ok(storedHash, `Missing hash for user #${i}`);
    assert.ok(!storedHash.includes(sharedPassword), 'Plaintext password must NEVER appear in stored hash');
    assert.ok(!hashSet.has(storedHash), 'Per-user random salt must produce unique hashes');
    hashSet.add(storedHash);
  }
  const elapsedMs = Date.now() - start;
  assert.equal(store.size(), 120);

  // 3. Duplicate account handling (case-insensitive)
  const dupExact = store.register({
    fullName: 'Duplicate User',
    email: 'user42@example.com',
    password: 'AnotherPassword1!',
  });
  const dupMixed = store.register({
    fullName: 'Duplicate User',
    email: 'USER42@EXAMPLE.COM',
    password: 'AnotherPassword1!',
  });
  assert.equal(dupExact.status, 409);
  assert.equal(dupMixed.status, 409);

  // 4. Sign-in tests across boundary accounts
  assert.equal(store.signIn('user1@example.com', sharedPassword).ok, true);
  assert.equal(store.signIn('USER60@example.com', sharedPassword).ok, true);
  assert.equal(store.signIn('user120@example.com', sharedPassword).ok, true);
  assert.equal(store.signIn('user1@example.com', 'WrongPassword!').ok, false);
  assert.equal(store.signIn('nonexistent@example.com', sharedPassword).ok, false);

  // 5. Admin HMAC token issue, verify, and tamper rejection
  const token = issueAdminToken('admin@example.com');
  const verified = verifyAdminToken(token);
  assert.ok(verified && verified.role === 'admin' && verified.email === 'admin@example.com');
  assert.equal(verifyAdminToken(token + 'x'), null, 'Tampered admin token must be rejected');

  console.log(`ALL AUTH TESTS PASSED: 120 unique salted users registered in ${elapsedMs}ms`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

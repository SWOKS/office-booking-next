import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';

const options = { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 };
const passwordHashPattern = /^scrypt-v1(-trim)?\$([a-f0-9]{32})\$([a-f0-9]{128})$/;

function deriveKey(password: string, salt: Buffer): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(password, salt, 64, options, (error, key) => {
      if (error) reject(error);
      else resolve(key);
    });
  });
}

export async function hashPassword(password: string, { legacyTrim = false } = {}): Promise<string> {
  const salt = randomBytes(16);
  const hash = await deriveKey(legacyTrim ? password.trim() : password, salt);
  return `scrypt-v1${legacyTrim ? '-trim' : ''}$${salt.toString('hex')}$${hash.toString('hex')}`;
}

export async function verifyPassword(password: string, storedPassword: string) {
  const [, trim, saltHex, hashHex] = passwordHashPattern.exec(storedPassword) ?? [];
  if (!saltHex || !hashHex) {
    return { valid: password.trim() === storedPassword.trim(), legacy: true };
  }

  const actual = await deriveKey(trim ? password.trim() : password, Buffer.from(saltHex, 'hex'));
  return { valid: timingSafeEqual(actual, Buffer.from(hashHex, 'hex')), legacy: false };
}

export function isPasswordHash(value: string): boolean {
  return passwordHashPattern.test(value);
}

import { createHash, randomBytes, randomUUID, scrypt, timingSafeEqual } from 'node:crypto';
import type { AccountSecrets } from './application';

function deriveKey(password: string, salt: string) {
  return new Promise<Buffer>((resolve, reject) => {
    scrypt(password, salt, 64, { N: 32768, maxmem: 64 * 1024 * 1024 }, (error, key) => {
      if (error) reject(error);
      else resolve(key);
    });
  });
}

export function createAccountSecrets(): AccountSecrets {
  const dummySalt = randomBytes(16).toString('hex');

  return {
    newAccountId: randomUUID,
    newToken: () => randomBytes(32).toString('hex'),
    digestToken: (token) => createHash('sha256').update(token).digest('hex'),
    async hashPassword(password) {
      const salt = randomBytes(16).toString('hex');
      const hash = await deriveKey(password, salt);
      return { salt, hash: hash.toString('hex') };
    },
    async verifyPassword(password, stored) {
      const hash = await deriveKey(password, stored?.salt ?? dummySalt);
      return Boolean(stored && timingSafeEqual(hash, Buffer.from(stored.hash, 'hex')));
    },
  };
}

import { createHash, randomBytes, randomUUID, scrypt, timingSafeEqual } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';
import type { DatabaseSync } from 'node:sqlite';
import { readJson, RequestError, respond } from './http';

function deriveKey(password: string, salt: string) {
  return new Promise<Buffer>((resolve, reject) => {
    scrypt(password, salt, 64, { N: 32768, maxmem: 64 * 1024 * 1024 }, (error, key) => {
      if (error) reject(error);
      else resolve(key);
    });
  });
}
const cookieName = 'oshinarabe_session';
const sessionSeconds = 7 * 24 * 60 * 60;

function digest(token: string) {
  return createHash('sha256').update(token).digest('hex');
}

function sessionToken(request: IncomingMessage) {
  const cookie = request.headers.cookie?.split(';').map((part) => part.trim())
    .find((part) => part.startsWith(cookieName + '='));
  return cookie?.slice(cookieName.length + 1) ?? '';
}

function setCookie(request: IncomingMessage, response: ServerResponse, token: string) {
  const host = request.headers.host ?? '';
  const loopback = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host);
  const secure = !loopback || request.headers['x-forwarded-proto'] === 'https';
  response.setHeader('Set-Cookie', `${cookieName}=${token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${token ? sessionSeconds : 0}${secure ? '; Secure' : ''}`);
}

export function accountRoutes(db: DatabaseSync) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS accounts (
      id TEXT PRIMARY KEY, email TEXT UNIQUE NOT NULL, salt TEXT NOT NULL, password_hash TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS sessions (
      token_hash TEXT PRIMARY KEY, account_id TEXT NOT NULL REFERENCES accounts(id), expires_at INTEGER NOT NULL
    );
  `);

  const findAccount = db.prepare('SELECT id, salt, password_hash FROM accounts WHERE email = ?');
  const insertAccount = db.prepare('INSERT OR IGNORE INTO accounts VALUES (?, ?, ?, ?)');
  const insertSession = db.prepare('INSERT INTO sessions VALUES (?, ?, ?)');
  const deleteSession = db.prepare('DELETE FROM sessions WHERE token_hash = ?');
  const deleteExpired = db.prepare('DELETE FROM sessions WHERE expires_at <= ?');
  const findSession = db.prepare('SELECT account_id FROM sessions WHERE token_hash = ? AND expires_at > ?');
  const dummySalt = randomBytes(16).toString('hex');
  let hashesInProgress = 0;

  function accountId(request: IncomingMessage) {
    const token = sessionToken(request);
    if (!/^[a-f0-9]{64}$/.test(token)) return undefined;
    return findSession.get(digest(token), Date.now())?.account_id as string | undefined;
  }

  async function handle(request: IncomingMessage, response: ServerResponse, path: string) {
    if (request.method === 'GET' && path === '/api/session') {
      respond(response, 200, { authenticated: Boolean(accountId(request)) });
      return;
    }

    if (request.method !== 'POST') throw new RequestError(404);
    if (path === '/api/logout') {
      await readJson(request);
      deleteSession.run(digest(sessionToken(request)));
      setCookie(request, response, '');
      respond(response, 200, { authenticated: false });
      return;
    }

    const signup = path === '/api/signup';
    if (!signup && path !== '/api/login') throw new RequestError(404);

    const input = await readJson(request) as { email?: unknown; password?: unknown } | null;
    const email = typeof input?.email === 'string' ? input.email.trim().toLowerCase() : '';
    const password = input?.password;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254
      || typeof password !== 'string' || password.length < 8 || password.length > 128) {
      throw new RequestError(400);
    }
    if (hashesInProgress >= 4) throw new RequestError(429);

    const account = findAccount.get(email) as { id: string; salt: string; password_hash: string } | undefined;
    const salt = signup ? randomBytes(16).toString('hex') : account?.salt ?? dummySalt;
    hashesInProgress++;
    let hash: Buffer;
    try {
      hash = await deriveKey(password, salt);
    } finally {
      hashesInProgress--;
    }

    const id = signup ? randomUUID() : account?.id;
    if (signup) {
      if (insertAccount.run(id!, email, salt, hash.toString('hex')).changes !== 1) throw new RequestError(409);
    } else if (!account || !timingSafeEqual(hash, Buffer.from(account.password_hash, 'hex'))) {
      throw new RequestError(401);
    }

    const token = randomBytes(32).toString('hex');
    deleteExpired.run(Date.now());
    deleteSession.run(digest(sessionToken(request)));
    insertSession.run(digest(token), id!, Date.now() + sessionSeconds * 1000);
    setCookie(request, response, token);
    respond(response, 200, { authenticated: true });
  }

  return { accountId, handle };
}

import { createHash, randomBytes, randomUUID, scrypt, timingSafeEqual } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Pool, ResultSetHeader, RowDataPacket } from 'mysql2/promise';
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

export async function createAccountSchema(db: Pool) {
  await db.query(`
    CREATE TABLE IF NOT EXISTS accounts (
      id VARCHAR(36) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
      email VARCHAR(254) COLLATE utf8mb4_bin UNIQUE NOT NULL,
      salt CHAR(32) CHARACTER SET ascii NOT NULL,
      password_hash CHAR(128) CHARACTER SET ascii NOT NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);
  await db.query(`
    CREATE TABLE IF NOT EXISTS sessions (
      token_hash CHAR(64) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
      account_id VARCHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
      expires_at BIGINT NOT NULL,
      INDEX (expires_at),
      FOREIGN KEY (account_id) REFERENCES accounts(id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);
}

interface AccountRow extends RowDataPacket {
  id: string;
  salt: string;
  password_hash: string;
}

interface SessionRow extends RowDataPacket {
  account_id: string;
}

export function accountRoutes(db: Pool) {
  const dummySalt = randomBytes(16).toString('hex');
  let hashesInProgress = 0;

  async function accountId(request: IncomingMessage) {
    const token = sessionToken(request);
    if (!/^[a-f0-9]{64}$/.test(token)) return undefined;
    const [sessions] = await db.execute<SessionRow[]>(
      'SELECT account_id FROM sessions WHERE token_hash = ? AND expires_at > ?',
      [digest(token), Date.now()],
    );
    return sessions[0]?.account_id;
  }

  async function handle(request: IncomingMessage, response: ServerResponse, path: string) {
    if (request.method === 'GET' && path === '/api/session') {
      respond(response, 200, { authenticated: Boolean(await accountId(request)) });
      return;
    }

    if (request.method !== 'POST') throw new RequestError(404);
    if (path === '/api/logout') {
      await readJson(request);
      await db.execute('DELETE FROM sessions WHERE token_hash = ?', [digest(sessionToken(request))]);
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

    const [rows] = await db.execute<AccountRow[]>('SELECT id, salt, password_hash FROM accounts WHERE email = ?', [email]);
    const account = rows[0];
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
      const [result] = await db.execute<ResultSetHeader>(
        'INSERT IGNORE INTO accounts (id, email, salt, password_hash) VALUES (?, ?, ?, ?)',
        [id, email, salt, hash.toString('hex')],
      );
      if (result.affectedRows !== 1) throw new RequestError(409);
    } else if (!account || !timingSafeEqual(hash, Buffer.from(account.password_hash, 'hex'))) {
      throw new RequestError(401);
    }

    const token = randomBytes(32).toString('hex');
    await db.execute('DELETE FROM sessions WHERE expires_at <= ?', [Date.now()]);
    await db.execute('DELETE FROM sessions WHERE token_hash = ?', [digest(sessionToken(request))]);
    await db.execute('INSERT INTO sessions (token_hash, account_id, expires_at) VALUES (?, ?, ?)', [
      digest(token), id, Date.now() + sessionSeconds * 1000,
    ]);
    setCookie(request, response, token);
    respond(response, 200, { authenticated: true });
  }

  return { accountId, handle };
}

import type { IncomingMessage, ServerResponse } from 'node:http';
import { readJson, RequestError, respond } from '../http';
import { AccountError } from './application';
import type { createAccountService } from './application';
import { sessionLifetimeSeconds } from './domain';

const cookieName = 'oshinarabe_session';

function sessionToken(request: IncomingMessage) {
  const cookie = request.headers.cookie?.split(';').map((part) => part.trim())
    .find((part) => part.startsWith(cookieName + '='));
  return cookie?.slice(cookieName.length + 1) ?? '';
}

function setCookie(request: IncomingMessage, response: ServerResponse, token: string) {
  const host = request.headers.host ?? '';
  const loopback = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host);
  const secure = !loopback || request.headers['x-forwarded-proto'] === 'https';
  response.setHeader('Set-Cookie', `${cookieName}=${token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${token ? sessionLifetimeSeconds : 0}${secure ? '; Secure' : ''}`);
}

const errorStatus = {
  invalid_credentials: 400,
  login_failed: 401,
  email_in_use: 409,
  busy: 429,
  invalid_reset: 400,
  mail_unavailable: 503,
} as const;

export function accountRoutes(accounts: ReturnType<typeof createAccountService>) {
  const accountId = (request: IncomingMessage) => accounts.accountId(sessionToken(request));

  async function handle(request: IncomingMessage, response: ServerResponse, path: string) {
    if (request.method === 'GET' && path === '/api/session') {
      return respond(response, 200, { authenticated: Boolean(await accountId(request)) });
    }

    if (request.method !== 'POST') throw new RequestError(404);
    if (path === '/api/logout') {
      await readJson(request);
      await accounts.logout(sessionToken(request));
      setCookie(request, response, '');
      return respond(response, 200, { authenticated: false });
    }

    try {
      if (path === '/api/password-reset/request') {
        await accounts.requestReset(await readJson(request));
        return respond(response, 202, { accepted: true });
      }
      if (path === '/api/password-reset/complete') {
        await accounts.completeReset(await readJson(request));
        setCookie(request, response, '');
        return respond(response, 200, { updated: true });
      }

      const signup = path === '/api/signup';
      if (!signup && path !== '/api/login') throw new RequestError(404);
      const input = await readJson(request);
      const oldToken = sessionToken(request);
      const token = signup ? await accounts.signup(input, oldToken) : await accounts.login(input, oldToken);
      setCookie(request, response, token);
      respond(response, 200, { authenticated: true });
    } catch (error) {
      if (error instanceof AccountError) throw new RequestError(errorStatus[error.code]);
      throw error;
    }
  }

  return { accountId, handle };
}

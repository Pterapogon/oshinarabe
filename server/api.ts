import { randomUUID } from 'node:crypto';
import type { Connect, Plugin } from 'vite';
import { createAccountService } from './accounts/application';
import { createAccountSecrets } from './accounts/crypto';
import { mailpitPasswordReset } from './accounts/mailpit';
import { accountRoutes } from './accounts/http';
import { createAccountSchema, mysqlAccounts } from './accounts/mysql';
import { createSavedBoardService } from './boards/application';
import { savedBoardRoutes } from './boards/http';
import { createSavedBoardSchema, mysqlSavedBoards } from './boards/mysql';
import { openDatabase } from './database';
import { RequestError, respond } from './http';

export function accountApi(env: Record<string, string>): Plugin {
  function install(server: { middlewares: Connect.Server; httpServer: { once: (event: 'close', listener: () => void) => unknown } | null }) {
    const db = openDatabase(env);
    const accounts = accountRoutes(createAccountService(mysqlAccounts(db), createAccountSecrets(), mailpitPasswordReset(env)));
    const boards = savedBoardRoutes(createSavedBoardService(mysqlSavedBoards(db), randomUUID));
    let schema: Promise<void> | undefined;
    server.httpServer?.once('close', () => { void db.end(); });

    server.middlewares.use((request, response, next) => {
      const route = request.url?.split('?')[0];
      if (!route?.startsWith('/api/')) return next();
      const site = request.headers['sec-fetch-site'];
      if (request.method !== 'GET' && site && site !== 'same-origin' && site !== 'none') {
        return respond(response, 403, { error: 'request_failed' });
      }
      async function handle(path: string) {
        schema ??= createAccountSchema(db).then(() => createSavedBoardSchema(db)).catch((error: unknown) => {
          schema = undefined;
          throw error;
        });
        await schema;
        if (path === '/api/boards' || path.startsWith('/api/boards/')) {
          const id = await accounts.accountId(request);
          if (!id) throw new RequestError(401);
          await boards(request, response, path, id);
        } else {
          await accounts.handle(request, response, path);
        }
      }
      void handle(route).catch((error: unknown) => {
        if ((route === '/api/signup' || route === '/api/password-reset/request') && !(error instanceof RequestError)) {
          const code = error instanceof Error && 'code' in error ? error.code : undefined;
          const safeCode = typeof code === 'string' && /^[A-Z][A-Z0-9_]{1,40}$/.test(code) ? code : 'UNKNOWN';
          console.error(route === '/api/signup' ? 'Signup failed:' : 'Password reset request failed:', safeCode);
        }
        respond(response, error instanceof RequestError ? error.status : 500, { error: 'request_failed' });
      });
    });
  }

  return {
    name: 'oshinarabe-api',
    configureServer: install,
    configurePreviewServer: install,
  };
}

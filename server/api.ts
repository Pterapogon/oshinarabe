import type { Connect, Plugin } from 'vite';
import { createAccountService } from './accounts/application';
import { createAccountSecrets } from './accounts/crypto';
import { accountRoutes } from './accounts/http';
import { createAccountSchema, mysqlAccounts } from './accounts/mysql';
import { openDatabase } from './database';
import { RequestError, respond } from './http';

export function accountApi(env: Record<string, string>): Plugin {
  function install(server: { middlewares: Connect.Server; httpServer: { once: (event: 'close', listener: () => void) => unknown } | null }) {
    const db = openDatabase(env);
    const accounts = accountRoutes(createAccountService(mysqlAccounts(db), createAccountSecrets()));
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
        schema ??= createAccountSchema(db).catch((error: unknown) => {
          schema = undefined;
          throw error;
        });
        await schema;
        await accounts.handle(request, response, path);
      }
      void handle(route).catch((error: unknown) => {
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

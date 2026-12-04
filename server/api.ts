import type { Connect, Plugin } from 'vite';
import { accountRoutes, createAccountSchema } from './accounts';
import { openDatabase } from './database';
import { RequestError, respond } from './http';
import { createSavedBoardSchema, savedBoardRoutes } from './savedBoards';

export function accountApi(env: Record<string, string>): Plugin {
  function install(server: { middlewares: Connect.Server; httpServer: { once: (event: 'close', listener: () => void) => unknown } | null }) {
    const db = openDatabase(env);
    const accounts = accountRoutes(db);
    const boards = savedBoardRoutes(db);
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

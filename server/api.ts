import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type { Connect, Plugin } from 'vite';
import { accountRoutes } from './accounts';
import { RequestError, respond } from './http';
import { savedBoardRoutes } from './savedBoards';

export function accountApi(): Plugin {
  function install(server: { middlewares: Connect.Server; httpServer: { once: (event: 'close', listener: () => void) => unknown } | null }) {
    const path = resolve(process.env.OSHINARABE_DB_PATH ?? '.data/oshinarabe.sqlite');
    mkdirSync(dirname(path), { recursive: true, mode: 0o700 });
    const db = new DatabaseSync(path);
    db.exec('PRAGMA journal_mode = WAL; PRAGMA busy_timeout = 5000; PRAGMA foreign_keys = ON;');
    const accounts = accountRoutes(db);
    const boards = savedBoardRoutes(db);
    server.httpServer?.once('close', () => db.close());

    server.middlewares.use((request, response, next) => {
      const route = request.url?.split('?')[0];
      if (!route?.startsWith('/api/')) return next();
      const site = request.headers['sec-fetch-site'];
      if (request.method !== 'GET' && site && site !== 'same-origin' && site !== 'none') {
        return respond(response, 403, { error: 'request_failed' });
      }
      async function handle(path: string) {
        if (path === '/api/boards' || path.startsWith('/api/boards/')) {
          const id = accounts.accountId(request);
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

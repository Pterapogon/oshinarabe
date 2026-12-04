import type { IncomingMessage, ServerResponse } from 'node:http';
import { readJson, RequestError, respond } from '../http';
import { SavedBoardError } from './application';
import type { createSavedBoardService } from './application';

const errorStatus = {
  invalid_board: 400,
  not_found: 404,
  limit_reached: 409,
} as const;

export function savedBoardRoutes(boards: ReturnType<typeof createSavedBoardService>) {
  return async (request: IncomingMessage, response: ServerResponse, path: string, accountId: string) => {
    const id = /^\/api\/boards\/([a-f0-9-]{36})$/.exec(path)?.[1];
    const collection = path === '/api/boards';

    try {
      if (request.method === 'GET' && collection) {
        return respond(response, 200, await boards.list(accountId));
      }
      if (request.method === 'GET' && id) {
        return respond(response, 200, await boards.open(accountId, id));
      }
      if (request.method === 'DELETE' && id) {
        await readJson(request);
        return respond(response, 200, await boards.remove(accountId, id));
      }
      if ((request.method === 'POST' && collection) || (request.method === 'PUT' && id)) {
        return respond(response, id ? 200 : 201, await boards.save(accountId, await readJson(request), id));
      }
      throw new RequestError(404);
    } catch (error) {
      if (error instanceof SavedBoardError) throw new RequestError(errorStatus[error.code]);
      throw error;
    }
  };
}

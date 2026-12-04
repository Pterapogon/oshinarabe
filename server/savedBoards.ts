import { randomUUID } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';
import type { DatabaseSync } from 'node:sqlite';
import { readBoard, savedBoardLimit } from '../src/tier-board/board';
import { readJson, RequestError, respond } from './http';

export function savedBoardRoutes(db: DatabaseSync) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS saved_boards (
      id TEXT PRIMARY KEY,
      account_id TEXT NOT NULL REFERENCES accounts(id),
      title TEXT NOT NULL,
      board TEXT NOT NULL,
      updated_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS saved_boards_account ON saved_boards(account_id, updated_at);
  `);

  const list = db.prepare('SELECT id, title FROM saved_boards WHERE account_id = ? ORDER BY updated_at DESC, id');
  const get = db.prepare('SELECT id, title, board FROM saved_boards WHERE id = ? AND account_id = ?');
  const insert = db.prepare(`
    INSERT INTO saved_boards (id, account_id, title, board, updated_at)
    SELECT ?, ?, ?, ?, ?
    WHERE (SELECT count(*) FROM saved_boards WHERE account_id = ?) < ?
  `);
  const update = db.prepare('UPDATE saved_boards SET title = ?, board = ?, updated_at = ? WHERE id = ? AND account_id = ?');
  const remove = db.prepare('DELETE FROM saved_boards WHERE id = ? AND account_id = ?');

  return async (request: IncomingMessage, response: ServerResponse, path: string, accountId: string) => {
    const id = /^\/api\/boards\/([a-f0-9-]{36})$/.exec(path)?.[1];
    const collection = path === '/api/boards';

    if (request.method === 'GET' && collection) {
      return respond(response, 200, { boards: list.all(accountId) });
    }
    if (request.method === 'GET' && id) {
      const saved = get.get(id, accountId);
      if (!saved) throw new RequestError(404);
      return respond(response, 200, { ...saved, board: JSON.parse(String(saved.board)) });
    }
    if (request.method === 'DELETE' && id) {
      await readJson(request);
      if (remove.run(id, accountId).changes === 0) throw new RequestError(404);
      return respond(response, 200, { boards: list.all(accountId) });
    }
    if (!(request.method === 'POST' && collection) && !(request.method === 'PUT' && id)) {
      throw new RequestError(404);
    }

    const data = await readJson(request) as { title?: unknown; board?: unknown } | null;
    const title = typeof data?.title === 'string' ? data.title.trim() : '';
    const board = readBoard(data?.board);
    if (!title || title.length > 80 || !board) throw new RequestError(400);

    const savedId = id ?? randomUUID();
    const serialized = JSON.stringify(board);
    const now = Date.now();
    if (id) {
      if (update.run(title, serialized, now, id, accountId).changes === 0) throw new RequestError(404);
    } else if (insert.run(savedId, accountId, title, serialized, now, accountId, savedBoardLimit).changes === 0) {
      throw new RequestError(409);
    }
    respond(response, id ? 200 : 201, { id: savedId, title, boards: list.all(accountId) });
  };
}

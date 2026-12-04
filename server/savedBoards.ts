import { randomUUID } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Pool, ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { readBoard, savedBoardLimit } from '../src/tier-board/board';
import { readJson, RequestError, respond } from './http';

export async function createSavedBoardSchema(db: Pool) {
  await db.query(`
    CREATE TABLE IF NOT EXISTS saved_boards (
      id VARCHAR(36) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
      account_id VARCHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
      title VARCHAR(80) NOT NULL,
      board JSON NOT NULL,
      updated_at BIGINT NOT NULL,
      INDEX (account_id, updated_at),
      FOREIGN KEY (account_id) REFERENCES accounts(id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);
}

export function savedBoardRoutes(db: Pool) {
  async function list(accountId: string) {
    const [rows] = await db.execute<RowDataPacket[]>(
      'SELECT id, title FROM saved_boards WHERE account_id = ? ORDER BY updated_at DESC, id',
      [accountId],
    );
    return rows;
  }

  async function insert(accountId: string, id: string, title: string, board: string, updatedAt: number) {
    const connection = await db.getConnection();
    try {
      await connection.beginTransaction();
      // Serialize new saves for the same account before counting its boards.
      await connection.execute('SELECT id FROM accounts WHERE id = ? FOR UPDATE', [accountId]);
      const [rows] = await connection.execute<RowDataPacket[]>(
        'SELECT COUNT(*) AS total FROM saved_boards WHERE account_id = ?', [accountId],
      );
      if (Number(rows[0].total) >= savedBoardLimit) throw new RequestError(409);
      await connection.execute(
        'INSERT INTO saved_boards (id, account_id, title, board, updated_at) VALUES (?, ?, ?, ?, ?)',
        [id, accountId, title, board, updatedAt],
      );
      await connection.commit();
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  }

  return async (request: IncomingMessage, response: ServerResponse, path: string, accountId: string) => {
    const id = /^\/api\/boards\/([a-f0-9-]{36})$/.exec(path)?.[1];
    const collection = path === '/api/boards';

    if (request.method === 'GET' && collection) {
      return respond(response, 200, { boards: await list(accountId) });
    }
    if (request.method === 'GET' && id) {
      const [rows] = await db.execute<RowDataPacket[]>('SELECT id, title, board FROM saved_boards WHERE id = ? AND account_id = ?', [id, accountId]);
      if (!rows[0]) throw new RequestError(404);
      return respond(response, 200, rows[0]);
    }
    if (request.method === 'DELETE' && id) {
      await readJson(request);
      const [result] = await db.execute<ResultSetHeader>('DELETE FROM saved_boards WHERE id = ? AND account_id = ?', [id, accountId]);
      if (result.affectedRows === 0) throw new RequestError(404);
      return respond(response, 200, { boards: await list(accountId) });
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
      const [result] = await db.execute<ResultSetHeader>(
        'UPDATE saved_boards SET title = ?, board = ?, updated_at = ? WHERE id = ? AND account_id = ?',
        [title, serialized, now, id, accountId],
      );
      if (result.affectedRows === 0) throw new RequestError(404);
    } else {
      await insert(accountId, savedId, title, serialized, now);
    }
    respond(response, id ? 200 : 201, { id: savedId, title, boards: await list(accountId) });
  };
}

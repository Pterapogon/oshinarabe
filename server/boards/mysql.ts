import type { Pool, ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import type { BoardSummary, SavedBoard, SavedBoardRepository } from './application';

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

export function mysqlSavedBoards(db: Pool): SavedBoardRepository {
  return {
    async list(accountId) {
      const [rows] = await db.execute<(RowDataPacket & BoardSummary)[]>(
        'SELECT id, title FROM saved_boards WHERE account_id = ? ORDER BY updated_at DESC, id',
        [accountId],
      );
      return rows;
    },
    async find(accountId, id) {
      const [rows] = await db.execute<(RowDataPacket & SavedBoard)[]>(
        'SELECT id, title, board FROM saved_boards WHERE id = ? AND account_id = ?',
        [id, accountId],
      );
      return rows[0];
    },
    async createWithinLimit(accountId, saved, updatedAt, limit) {
      const connection = await db.getConnection();
      try {
        await connection.beginTransaction();
        // Serialize new saves for the same account before counting its boards.
        await connection.execute('SELECT id FROM accounts WHERE id = ? FOR UPDATE', [accountId]);
        const [rows] = await connection.execute<RowDataPacket[]>(
          'SELECT COUNT(*) AS total FROM saved_boards WHERE account_id = ?', [accountId],
        );
        if (Number(rows[0].total) >= limit) {
          await connection.rollback();
          return false;
        }
        await connection.execute(
          'INSERT INTO saved_boards (id, account_id, title, board, updated_at) VALUES (?, ?, ?, ?, ?)',
          [saved.id, accountId, saved.title, JSON.stringify(saved.board), updatedAt],
        );
        await connection.commit();
        return true;
      } catch (error) {
        await connection.rollback();
        throw error;
      } finally {
        connection.release();
      }
    },
    async update(accountId, saved, updatedAt) {
      const [result] = await db.execute<ResultSetHeader>(
        'UPDATE saved_boards SET title = ?, board = ?, updated_at = ? WHERE id = ? AND account_id = ?',
        [saved.title, JSON.stringify(saved.board), updatedAt, saved.id, accountId],
      );
      return result.affectedRows !== 0;
    },
    async remove(accountId, id) {
      const [result] = await db.execute<ResultSetHeader>(
        'DELETE FROM saved_boards WHERE id = ? AND account_id = ?', [id, accountId],
      );
      return result.affectedRows !== 0;
    },
  };
}

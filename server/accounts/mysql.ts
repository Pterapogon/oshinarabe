import type { Pool, ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import type { Account, AccountRepository } from './application';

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

export function mysqlAccounts(db: Pool): AccountRepository {
  return {
    async findByEmail(email) {
      const [rows] = await db.execute<(RowDataPacket & Account)[]>(
        'SELECT id, salt, password_hash AS hash FROM accounts WHERE email = ?',
        [email],
      );
      return rows[0];
    },
    async create(id, email, password) {
      const [result] = await db.execute<ResultSetHeader>(
        'INSERT IGNORE INTO accounts (id, email, salt, password_hash) VALUES (?, ?, ?, ?)',
        [id, email, password.salt, password.hash],
      );
      return result.affectedRows === 1;
    },
    async findSession(tokenHash, now) {
      const [rows] = await db.execute<(RowDataPacket & { accountId: string })[]>(
        'SELECT account_id AS accountId FROM sessions WHERE token_hash = ? AND expires_at > ?',
        [tokenHash, now],
      );
      return rows[0]?.accountId;
    },
    async removeSession(tokenHash) {
      await db.execute('DELETE FROM sessions WHERE token_hash = ?', [tokenHash]);
    },
    async issueSession(accountId, tokenHash, oldTokenHash, now, expiresAt) {
      await db.execute('DELETE FROM sessions WHERE expires_at <= ?', [now]);
      await db.execute('DELETE FROM sessions WHERE token_hash = ?', [oldTokenHash]);
      await db.execute('INSERT INTO sessions (token_hash, account_id, expires_at) VALUES (?, ?, ?)', [
        tokenHash, accountId, expiresAt,
      ]);
    },
  };
}

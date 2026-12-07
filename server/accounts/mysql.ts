import type { Pool, PoolConnection, ResultSetHeader, RowDataPacket } from 'mysql2/promise';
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
  await db.query(`
    CREATE TABLE IF NOT EXISTS password_resets (
      account_id VARCHAR(36) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
      token_hash CHAR(64) CHARACTER SET ascii COLLATE ascii_bin UNIQUE NOT NULL,
      issued_at BIGINT NOT NULL,
      expires_at BIGINT NOT NULL,
      FOREIGN KEY (account_id) REFERENCES accounts(id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);
}

async function transaction<T>(db: Pool, run: (connection: PoolConnection) => Promise<T>): Promise<T> {
  const connection = await db.getConnection();
  try {
    await connection.beginTransaction();
    const result = await run(connection);
    await connection.commit();
    return result;
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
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
    async issueSession(account, tokenHash, oldTokenHash, now, expiresAt) {
      await db.execute('DELETE FROM sessions WHERE expires_at <= ?', [now]);
      return transaction(db, async (connection) => {
        const [rows] = await connection.execute<RowDataPacket[]>(
          'SELECT id FROM accounts WHERE id = ? AND password_hash = ? FOR UPDATE', [account.id, account.hash],
        );
        if (!rows.length) return false;
        await connection.execute('DELETE FROM sessions WHERE token_hash = ?', [oldTokenHash]);
        await connection.execute('INSERT INTO sessions (token_hash, account_id, expires_at) VALUES (?, ?, ?)', [
          tokenHash, account.id, expiresAt,
        ]);
        return true;
      });
    },
    async issueReset(accountId, tokenHash, now, expiresAt, allowBefore) {
      return transaction(db, async (connection) => {
        await connection.execute('SELECT id FROM accounts WHERE id = ? FOR UPDATE', [accountId]);
        const [updated] = await connection.execute<ResultSetHeader>(
          'UPDATE password_resets SET token_hash = ?, issued_at = ?, expires_at = ? WHERE account_id = ? AND issued_at <= ?',
          [tokenHash, now, expiresAt, accountId, allowBefore],
        );
        if (updated.affectedRows > 0) return true;
        const [inserted] = await connection.execute<ResultSetHeader>(
          'INSERT IGNORE INTO password_resets (account_id, token_hash, issued_at, expires_at) VALUES (?, ?, ?, ?)',
          [accountId, tokenHash, now, expiresAt],
        );
        return inserted.affectedRows > 0;
      });
    },
    async cancelReset(accountId, tokenHash) {
      await db.execute('DELETE FROM password_resets WHERE account_id = ? AND token_hash = ?', [accountId, tokenHash]);
    },
    async resetPassword(tokenHash, password, now) {
      const [rows] = await db.execute<(RowDataPacket & { accountId: string })[]>(
        'SELECT account_id AS accountId FROM password_resets WHERE token_hash = ? AND expires_at > ?',
        [tokenHash, now],
      );
      const accountId = rows[0]?.accountId;
      if (!accountId) return false;
      return transaction(db, async (connection) => {
        await connection.execute('SELECT id FROM accounts WHERE id = ? FOR UPDATE', [accountId]);
        const [deleted] = await connection.execute<ResultSetHeader>(
          'DELETE FROM password_resets WHERE account_id = ? AND token_hash = ? AND expires_at > ?',
          [accountId, tokenHash, Date.now()],
        );
        if (!deleted.affectedRows) return false;
        await connection.execute('UPDATE accounts SET salt = ?, password_hash = ? WHERE id = ?', [
          password.salt, password.hash, accountId,
        ]);
        await connection.execute('DELETE FROM sessions WHERE account_id = ?', [accountId]);
        return true;
      });
    },
  };
}

import { readFileSync } from 'node:fs';
import { createPool } from 'mysql2/promise';

export function openDatabase(env: Record<string, string>) {
  if (!env.MYSQL_PASSWORD) throw new Error('MYSQL_PASSWORD is required. See README.md.');

  return createPool({
    host: env.MYSQL_HOST || '127.0.0.1',
    port: Number(env.MYSQL_PORT || 3307),
    user: env.MYSQL_USER || 'oshinarabe',
    password: env.MYSQL_PASSWORD,
    database: env.MYSQL_DATABASE || 'oshinarabe',
    ssl: {
      ca: readFileSync(env.MYSQL_TLS_CA_FILE || '.mysql-tls/server-cert.pem', 'utf8'),
      rejectUnauthorized: true,
      verifyIdentity: true,
    },
    connectionLimit: 10,
    charset: 'utf8mb4',
  });
}

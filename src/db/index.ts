import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from './schema.ts';

declare global {
  var _postgresPool: Pool | undefined;
}

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`${name} must be set. Copy .env.example to .env and fill in Postgres credentials.`);
  }
  return value;
}

export const createPool = () => {
  if (!global._postgresPool) {
    global._postgresPool = new Pool({
      host: requireEnv('SQL_HOST'),
      user: requireEnv('SQL_USER'),
      password: requireEnv('SQL_PASSWORD'),
      database: requireEnv('SQL_DB_NAME'),
      max: 10,
      connectionTimeoutMillis: 15000,
      ssl: process.env.SQL_SSL === 'true'
        ? { rejectUnauthorized: process.env.SQL_SSL_REJECT_UNAUTHORIZED !== 'false' }
        : false,
    });

    global._postgresPool.on('error', (err) => {
      console.error('Unexpected error on idle SQL pool client:', err);
    });
  }
  return global._postgresPool;
};

const pool = createPool();

export const db = drizzle(pool, { schema });

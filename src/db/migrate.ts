import 'dotenv/config';
import path from 'path';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { db } from './index.ts';

const folder = path.resolve(process.cwd(), 'drizzle');

migrate(db, { migrationsFolder: folder })
  .then(() => {
    console.log(`Applied migrations from ${folder}`);
    process.exit(0);
  })
  .catch((error: unknown) => {
    console.error('Migration failed:', error);
    process.exit(1);
  });

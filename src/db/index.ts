// Database connection, migrations and the default local user.
import fs from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";
import { eq } from "drizzle-orm";
import { drizzle, type BetterSQLite3Database } from "drizzle-orm/better-sqlite3";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import * as schema from "./schema";

export type Db = BetterSQLite3Database<typeof schema>;

export const DEFAULT_DB_PATH = path.join(process.cwd(), "data", "tichu.db");
const MIGRATIONS_DIR = path.join(process.cwd(), "drizzle");

// v1 has a single local user without login (docs/SPEC.md).
export const DEFAULT_USER_ID = 1;
const DEFAULT_USER_NAME = "Παίκτης";

/** Opens (and creates if needed) a database, applying all migrations. Pass ":memory:" for tests. */
export function openDb(file: string = DEFAULT_DB_PATH): Db {
  if (file !== ":memory:") fs.mkdirSync(path.dirname(file), { recursive: true });
  const sqlite = new Database(file);
  sqlite.pragma("journal_mode = WAL");
  sqlite.pragma("foreign_keys = ON");
  const db = drizzle(sqlite, { schema });
  migrate(db, { migrationsFolder: MIGRATIONS_DIR });
  ensureDefaultUser(db);
  return db;
}

/** Creates the default local user if it does not exist yet. Safe to call repeatedly. */
export function ensureDefaultUser(db: Db) {
  const existing = db
    .select()
    .from(schema.users)
    .where(eq(schema.users.id, DEFAULT_USER_ID))
    .get();
  if (existing) return existing;
  return db
    .insert(schema.users)
    .values({ id: DEFAULT_USER_ID, name: DEFAULT_USER_NAME })
    .returning()
    .get();
}

let shared: Db | undefined;

/** Shared app database (server-side only). */
export function getDb(): Db {
  shared ??= openDb();
  return shared;
}

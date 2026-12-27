/** An in-memory SQLite database made with the real migrations and game rules, behind D1's interface. */
import { readdirSync, readFileSync } from 'node:fs';
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import type { D1Database, D1Statement } from '../src/db.ts';

const ROOT = new URL('../', import.meta.url);

export function openDatabase(): { sqlite: DatabaseSync; DB: D1Database } {
  const sqlite = new DatabaseSync(':memory:');
  for (const folder of ['migrations/', 'games/']) {
    for (const file of readdirSync(new URL(folder, ROOT)).sort()) {
      sqlite.exec(readFileSync(new URL(folder + file, ROOT), 'utf8'));
    }
  }
  const DB: D1Database = {
    prepare(sql) {
      let values: Record<string, SQLInputValue> | SQLInputValue[] = [];
      const args = () => (Array.isArray(values) ? values : [values]) as SQLInputValue[];
      const statement: D1Statement = {
        bind(...bound) {
          const list = bound as SQLInputValue[];
          // Node takes numbered parameters (?1) by name only.
          values = /\?\d/.test(sql) ? Object.fromEntries(list.map((v, i) => [`?${i + 1}`, v])) : list;
          return statement;
        },
        first: async <T>() => (sqlite.prepare(sql).get(...args()) ?? null) as T | null,
        all: async <T>() => ({ results: sqlite.prepare(sql).all(...args()) as T[] }),
        run: async () => sqlite.prepare(sql).run(...args()),
      };
      return statement;
    },
    async batch(statements) {
      sqlite.exec('BEGIN');
      try {
        for (const statement of statements) await statement.run();
        sqlite.exec('COMMIT');
      } catch (err) {
        sqlite.exec('ROLLBACK');
        throw err;
      }
    },
  };
  return { sqlite, DB };
}

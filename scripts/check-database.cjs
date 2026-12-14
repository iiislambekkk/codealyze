/* eslint-disable @typescript-eslint/no-require-imports */
require('dotenv').config({ quiet: true });
const Database = require('better-sqlite3');
const assert = require('node:assert/strict');

const url = process.env.SQLITE_DATABASE_URL ?? 'file:./prisma/codegrade.sqlite';
const db = new Database(url.replace(/^file:/, ''), { readonly: true, fileMustExist: true });
try {
  assert.equal(db.pragma('integrity_check', { simple: true }), 'ok');
  assert.deepEqual(db.pragma('foreign_key_check'), []);
  const tables = db.prepare("SELECT name FROM sqlite_schema WHERE type = 'table'").pluck().all();
  for (const name of ['user', 'session', 'account', 'verification', 'Classroom', 'Membership', 'Assignment', 'TestCase', 'Submission']) {
    assert.ok(tables.includes(name), `Missing table: ${name}`);
  }
  console.log('SQLite integrity, foreign keys, and application tables verified.');
} finally {
  db.close();
}

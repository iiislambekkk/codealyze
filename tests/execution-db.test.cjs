/* eslint-disable @typescript-eslint/no-require-imports */
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const Database = require('better-sqlite3');

test('SQLite migration installs active-run and idempotency constraints', () => {
  const db = new Database(':memory:');
  try {
    db.exec(readFileSync('prisma/migrations-sqlite/20261214000000_sqlite/migration.sql', 'utf8'));
    const indexes = db.prepare("SELECT name, sql FROM sqlite_schema WHERE type = 'index' AND tbl_name = 'Submission'").all();
    assert.match(indexes.find(x => x.name === 'Submission_one_active_student_idx')?.sql ?? '', /UNIQUE.*studentId.*QUEUED.*RUNNING/);
    assert.match(indexes.find(x => x.name === 'Submission_requestKey_key')?.sql ?? '', /UNIQUE.*requestKey/);
    const columns = db.pragma('table_info(Submission)');
    for (const name of ['requestKey', 'leaseToken', 'leaseExpiresAt', 'failureKind']) {
      assert.ok(columns.some(x => x.name === name));
    }
  } finally {
    db.close();
  }
});

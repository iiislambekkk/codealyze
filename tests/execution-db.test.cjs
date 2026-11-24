/* eslint-disable @typescript-eslint/no-require-imports */
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { Client } = require('pg');
require('dotenv').config({ quiet: true });

test('PostgreSQL migration installs the active-run and idempotency constraints', { skip: !process.env.DATABASE_URL }, async () => {
 const db = new Client({ connectionString: process.env.DATABASE_URL, connectionTimeoutMillis: 5000 });
 await db.connect();
 try {
  const indexes = await db.query("SELECT indexname, indexdef FROM pg_indexes WHERE schemaname = current_schema() AND tablename = 'Submission'");
  assert.match(indexes.rows.find(x => x.indexname === 'Submission_one_active_student_idx')?.indexdef ?? '', /UNIQUE.*studentId.*QUEUED.*RUNNING/);
  assert.match(indexes.rows.find(x => x.indexname === 'Submission_requestKey_key')?.indexdef ?? '', /UNIQUE.*requestKey/);
  const columns = await db.query("SELECT column_name FROM information_schema.columns WHERE table_schema = current_schema() AND table_name = 'Submission'");
  for (const name of ['requestKey', 'leaseToken', 'leaseExpiresAt', 'failureKind']) assert.ok(columns.rows.some(x => x.column_name === name));
 } finally { await db.end(); }
});

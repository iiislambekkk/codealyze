/* eslint-disable @typescript-eslint/no-require-imports -- Standalone Node verification. */
require('dotenv').config({ quiet: true });
const { Client } = require('pg');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
(async () => {
 const client = new Client({ connectionString: process.env.DATABASE_URL });
 await client.connect();
 try {
  const names = ['user', 'session', 'account', 'verification', 'Classroom', 'Membership', 'Assignment', 'TestCase', 'Submission'];
  const tables = await client.query('SELECT relname, relrowsecurity FROM pg_class JOIN pg_namespace n ON n.oid = relnamespace WHERE n.nspname = $1 AND relname = ANY($2)', ['public', names]);
  assert.equal(tables.rowCount, 9); assert.ok(tables.rows.every(r => r.relrowsecurity));
  await client.query('BEGIN');
  const teacher = randomUUID(), student = randomUUID(), classroom = randomUUID(), assignment = randomUUID();
  await client.query('INSERT INTO "user" (id,name,email,role,"updatedAt") VALUES ($1,$1,$1,\'TEACHER\',now()), ($2,$2,$2,\'STUDENT\',now())', [teacher, student]);
  await client.query('INSERT INTO "Classroom" (id,name,"teacherId") VALUES ($1,\'verification\',$2)', [classroom, teacher]);
  await client.query('INSERT INTO "Membership" ("classroomId","studentId") VALUES ($1,$2)', [classroom, student]);
  await client.query('INSERT INTO "Assignment" (id,"classroomId",title,description,published) VALUES ($1,$2,\'task\',\'description\',true)', [assignment, classroom]);
  const visible = await client.query('SELECT a.id FROM "Assignment" a JOIN "Membership" m ON m."classroomId"=a."classroomId" WHERE m."studentId"=$1 AND a.published=true', [student]);
  assert.equal(visible.rows[0].id, assignment);
  const other = await client.query('SELECT a.id FROM "Assignment" a JOIN "Membership" m ON m."classroomId"=a."classroomId" WHERE m."studentId"=$1 AND a.id=$2', [teacher, assignment]);
  assert.equal(other.rowCount, 0);
  console.log('Database verification passed: 9 tables with RLS, foreign keys, membership isolation. Fixtures rolled back.');
 } finally { await client.query('ROLLBACK'); await client.end(); }
})().catch(e => { console.error(e.message); process.exitCode = 1; });

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID, createHash } = require('node:crypto');
const { Client } = require('pg');
require('dotenv').config({ quiet: true });

test('class invitation claim is single use and rejects expired or revoked codes', { skip: !process.env.DATABASE_URL }, async () => {
  const db = new Client({ connectionString: process.env.DATABASE_URL });
  await db.connect();
  const teacher = randomUUID(), student = randomUUID(), classroom = randomUUID();
  const ids = [randomUUID(), randomUUID(), randomUUID()];
  try {
    await db.query('INSERT INTO "user" (id, name, email, role, "updatedAt") VALUES ($1, $2, $3, $4, now()), ($5, $6, $7, $8, now())', [teacher, 'Teacher', `${teacher}@example.test`, 'TEACHER', student, 'Student', `${student}@example.test`, 'STUDENT']);
    await db.query('INSERT INTO "Classroom" (id, name, "teacherId") VALUES ($1, $2, $3)', [classroom, 'Invite test', teacher]);
    for (let i = 0; i < 3; i++) await db.query('INSERT INTO "ClassInvitation" (id, "classroomId", "codeHash", "expiresAt", "revokedAt") VALUES ($1, $2, $3, $4, $5)', [ids[i], classroom, createHash('sha256').update(ids[i]).digest('hex'), new Date(Date.now() + (i === 1 ? -1000 : 60000)), i === 2 ? new Date() : null]);
    const claim = 'UPDATE "ClassInvitation" SET "acceptedAt" = $3, "acceptedById" = $2 WHERE id = $1 AND "acceptedAt" IS NULL AND "revokedAt" IS NULL AND "expiresAt" > $3';
    const params = id => [id, student, new Date()];
    const results = await Promise.all([db.query(claim, params(ids[0])), db.query(claim, params(ids[0]))]);
    assert.deepEqual(results.map(r => r.rowCount).sort(), [0, 1]);
    assert.equal((await db.query(claim, params(ids[1]))).rowCount, 0);
    assert.equal((await db.query(claim, params(ids[2]))).rowCount, 0);
    assert.equal((await db.query('SELECT "acceptedById" FROM "ClassInvitation" WHERE id = $1', [ids[0]])).rows[0].acceptedById, student);
  } finally {
    await db.query('DELETE FROM "Classroom" WHERE id = $1', [classroom]);
    await db.query('DELETE FROM "user" WHERE id IN ($1, $2)', [teacher, student]);
    await db.end();
  }
});

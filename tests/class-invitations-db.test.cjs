/* eslint-disable @typescript-eslint/no-require-imports */
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const Database = require('better-sqlite3');

test('class invitation claim is single use and rejects expired or revoked codes', () => {
  const db = new Database(':memory:');
  const now = new Date().toISOString();
  const future = new Date(Date.now() + 60000).toISOString();
  const past = new Date(Date.now() - 60000).toISOString();
  try {
    db.exec(readFileSync('prisma/migrations-sqlite/20261214000000_sqlite/migration.sql', 'utf8'));
    const addUser = db.prepare('INSERT INTO "user" (id, name, email, role, "updatedAt") VALUES (?, ?, ?, ?, ?)');
    addUser.run('teacher', 'Teacher', 'teacher@example.test', 'TEACHER', now);
    addUser.run('student', 'Student', 'student@example.test', 'STUDENT', now);
    db.prepare('INSERT INTO "Classroom" (id, name, "teacherId") VALUES (?, ?, ?)').run('class', 'Invite test', 'teacher');
    const add = db.prepare('INSERT INTO "ClassInvitation" (id, "classroomId", "codeHash", "expiresAt", "revokedAt") VALUES (?, ?, ?, ?, ?)');
    add.run('valid', 'class', 'valid-hash', future, null);
    add.run('expired', 'class', 'expired-hash', past, null);
    add.run('revoked', 'class', 'revoked-hash', future, now);
    const claim = db.prepare('UPDATE "ClassInvitation" SET "acceptedAt" = @now, "acceptedById" = @student WHERE id = @id AND "acceptedAt" IS NULL AND "revokedAt" IS NULL AND "expiresAt" > @now');
    const claimCode = id => claim.run({ id, student: 'student', now }).changes;
    assert.equal(claimCode('valid'), 1);
    assert.equal(claimCode('valid'), 0);
    assert.equal(claimCode('expired'), 0);
    assert.equal(claimCode('revoked'), 0);
    assert.equal(db.prepare('SELECT "acceptedById" FROM "ClassInvitation" WHERE id = ?').pluck().get('valid'), 'student');
  } finally {
    db.close();
  }
});

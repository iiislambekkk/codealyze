/* eslint-disable @typescript-eslint/no-require-imports -- Node CommonJS test harness. */
const { test } = require('node:test');
const assert = require('node:assert/strict');
const ts = require('typescript');
const fs = require('node:fs');
function handler({ session = { user: { id: 'student', role: 'STUDENT' } }, assignment = null, reservation = null, runner = async () => ({ exitCode: 0, stdout: 'secret', stderr: '' }) } = {}) {
 const updates = [];
 const prisma = { assignment: { findFirst: async args => { assert.equal(args.where.classroom.members.some.studentId, 'student'); assert.equal(args.where.published, true); return assignment; } }, $transaction: async () => reservation, submission: { update: async value => updates.push(value) } };
 const deps = { 'next/headers': { headers: async () => new Headers() }, zod: require('zod'), '@/lib/auth': { auth: { api: { getSession: async () => session } } }, '@/lib/prisma': { prisma }, '@/lib/python-runner': { runPython: runner }, '@/lib/grading': { grade: r => Math.round(r.filter(x => x.passed).length / r.length * 100), normalizeOutput: v => v.trimEnd() }, '@/lib/ai-feedback': { feedback: async () => 'analysis' } };
 const js = ts.transpileModule(fs.readFileSync('app/api/assignments/[id]/execute/route.ts', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
 const exports = {}; new Function('require', 'exports', js)(name => { if (!(name in deps)) throw new Error(name); return deps[name]; }, exports);
 return { post: exports.POST, updates };
}
function request(body = { mode: 'submit', code: 'print(1)' }, origin = 'https://codalyze.test') { return new Request('https://codalyze.test/api/assignments/a/execute', { method: 'POST', headers: { origin, 'Content-Type': 'application/json' }, body: JSON.stringify(body) }); }
const context = { params: Promise.resolve({ id: 'a' }) };
test('execution rejects cross-origin requests and unauthenticated users', async () => {
 assert.equal((await handler().post(request(undefined, 'https://evil.test'), context)).status, 403);
 assert.equal((await handler({ session: null }).post(request(), context)).status, 403);
});
test('execution enforces membership, deadline and limits', async () => {
 assert.equal((await handler().post(request(), context)).status, 404);
 assert.equal((await handler({ assignment: { dueAt: new Date(0) } }).post(request(), context)).status, 400);
 assert.equal((await handler({ assignment: { dueAt: null } }).post(request(), context)).status, 429);
});
test('hidden inputs and expected outputs never appear in returned or persisted results', async () => {
 const { post, updates } = handler({ assignment: { dueAt: null, description: 'task', tests: [{ input: 'private-input', expected: 'secret', hidden: true }] }, reservation: { id: 's' } });
 const response = await post(request(), context); const body = await response.json();
 assert.equal(body.score, 100); assert.deepEqual(body.results, [{ hidden: true, passed: true }]);
 assert.deepEqual(updates[0].data.results, body.results);
});
test('infrastructure failure saves ERROR without assigning zero', async () => {
 const { post, updates } = handler({ assignment: { dueAt: null, tests: [{ input: '', expected: '', hidden: false }] }, reservation: { id: 's' }, runner: async () => { throw new Error('offline'); } });
 assert.equal((await post(request(), context)).status, 503); assert.equal(updates[0].data.status, 'ERROR'); assert.equal(updates[0].data.score, undefined);
});

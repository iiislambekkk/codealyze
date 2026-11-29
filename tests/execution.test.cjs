/* eslint-disable @typescript-eslint/no-require-imports */
const { test } = require('node:test');
const assert = require('node:assert/strict');
const ts = require('typescript');
const fs = require('node:fs');
function load(path, deps) {
 const js = ts.transpileModule(fs.readFileSync(path, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
 const result = {}; new Function('require', 'exports', js)(name => { if (!(name in deps)) throw new Error(name); return deps[name]; }, result); return result;
}
const session = { user: { id: 'student', role: 'STUDENT' } };
const base = { 'next/headers': { headers: async () => new Headers() }, zod: require('zod'), '@/lib/auth': { auth: { api: { getSession: async () => session } } } };
const key = '00000000-0000-4000-8000-000000000001';
const context = { params: Promise.resolve({ id: 'a' }) };
function request(body = { mode: 'submit', code: 'print(1)', requestKey: key }, origin = 'https://codalyze.test') { return new Request('https://codalyze.test/api/assignments/a/execute', { method: 'POST', headers: { origin, 'Content-Type': 'application/json' }, body: JSON.stringify(body) }); }
test('acceptance rejects cross-origin and unauthenticated requests', async () => {
 const route = load('app/api/assignments/[id]/execute/route.ts', { ...base, '@/lib/prisma': { prisma: {} } });
 assert.equal((await route.POST(request(undefined, 'https://evil.test'), context)).status, 403);
 const noAuth = load('app/api/assignments/[id]/execute/route.ts', { ...base, 'next/headers': base['next/headers'], '@/lib/auth': { auth: { api: { getSession: async () => null } } }, '@/lib/prisma': { prisma: {} } });
 assert.equal((await noAuth.POST(request(), context)).status, 403);
});
test('acceptance is idempotent for the same student and assignment', async () => {
 const prisma = { user: { findUnique: async () => ({ mustChangePassword: false }) }, submission: { findUnique: async () => ({ id: 's', studentId: 'student', assignmentId: 'a', code: 'print(1)', kind: 'SUBMISSION', status: 'QUEUED' }) } };
 const route = load('app/api/assignments/[id]/execute/route.ts', { ...base, '@/lib/prisma': { prisma } });
 const response = await route.POST(request(), context);
 assert.equal(response.status, 200); assert.deepEqual(await response.json(), { id: 's', status: 'QUEUED' });
});
test('student execution stores only a public verdict for a hidden test', async () => {
 const updates = [];
 const submission = { id: 's', studentId: 'student', status: 'QUEUED', kind: 'SUBMISSION', code: 'print(1)', results: null, leaseExpiresAt: new Date(Date.now() + 120000), version: { tests: [{ input: 'private-input', expected: 'secret', hidden: true }] } };
 const prisma = { submission: { findFirst: async () => submission, updateMany: async args => { updates.push(args); return { count: 1 }; } } };
 const route = load('app/api/submissions/[id]/route.ts', { ...base, '@/lib/prisma': { prisma }, '@/lib/python-runner': { runPythonBatch: async () => [{ exitCode: 0, stdout: 'secret', stderr: '', outputLimitExceeded: false }] }, '@/lib/grading': { grade: () => 100, normalizeOutput: x => x } });
 const response = await route.POST(new Request('https://codalyze.test/api/submissions/s', { method: 'POST', headers: { origin: 'https://codalyze.test' } }), { params: Promise.resolve({ id: 's' }) });
 assert.equal(response.status, 200);
 assert.deepEqual(updates[1].data.results, [{ hidden: true, passed: true }]);
 assert.equal(JSON.stringify(updates[1]).includes('private-input'), false);
});
test('sandbox failure retains saved solution and no score', async () => {
 const updates = [];
 const s = { id: 's', studentId: 'student', status: 'QUEUED', kind: 'SUBMISSION', code: 'x', results: null, leaseExpiresAt: new Date(Date.now() + 120000), version: { tests: [{ input: '', expected: '', hidden: false }] } };
 const prisma = { submission: { findFirst: async () => s, updateMany: async args => { updates.push(args); return { count: 1 }; } } };
 const route = load('app/api/submissions/[id]/route.ts', { ...base, '@/lib/prisma': { prisma }, '@/lib/python-runner': { runPythonBatch: async () => { throw new Error('offline'); } }, '@/lib/grading': { grade: () => 0, normalizeOutput: x => x } });
 const response = await route.POST(new Request('https://codalyze.test/api/submissions/s', { method: 'POST', headers: { origin: 'https://codalyze.test' } }), { params: Promise.resolve({ id: 's' }) });
 assert.equal(response.status, 503); assert.equal(updates[1].data.failureKind, 'infrastructure'); assert.equal(updates[1].data.score, undefined);
});
test('completed tests are graded without starting another sandbox', async () => {
 const updates = [];
 const s = { id: 's', studentId: 'student', status: 'RUNNING', kind: 'SUBMISSION', code: 'x', results: [{ hidden: true, passed: false }], leaseExpiresAt: new Date(Date.now() + 120000), version: { tests: [{ input: 'private', expected: 'secret', hidden: true }] } };
 const prisma = { submission: { findFirst: async () => s, updateMany: async args => { updates.push(args); return { count: 1 }; } } };
 const route = load('app/api/submissions/[id]/route.ts', { ...base, '@/lib/prisma': { prisma }, '@/lib/python-runner': { runPython: async () => { throw new Error('must not run'); } }, '@/lib/grading': { grade: results => results.every(x => x.passed) ? 100 : 0, normalizeOutput: x => x } });
 const response = await route.POST(new Request('https://codalyze.test/api/submissions/s', { method: 'POST', headers: { origin: 'https://codalyze.test' } }), { params: Promise.resolve({ id: 's' }) });
 assert.equal(response.status, 200); assert.equal((await response.json()).score, 0); assert.equal(updates[0].data.status, 'GRADED');
});

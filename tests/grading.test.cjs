/* eslint-disable @typescript-eslint/no-require-imports -- Node CommonJS test harness. */
const { test } = require('node:test');
const assert = require('node:assert/strict');
const ts = require('typescript');
const fs = require('node:fs');
function load(path) {
 const compiled = ts.transpileModule(fs.readFileSync(path, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
 const exports = {}; new Function('exports', compiled)(exports); return exports;
}
const { normalizeOutput, grade } = load('lib/grading.ts');
const { safeRedirectPath } = load('lib/auth-redirect.ts');
test('comparison accepts CRLF and final whitespace, preserves meaningful spaces', () => {
 assert.equal(normalizeOutput('a\r\nb\n'), normalizeOutput('a\nb'));
 assert.notEqual(normalizeOutput(' a\n'), normalizeOutput('a\n'));
 assert.notEqual(normalizeOutput('a b'), normalizeOutput('a  b'));
});
test('grades include all tests, with deterministic rounding', () => {
 assert.equal(grade([{ passed: true }, { passed: false }, { passed: true }]), 67);
 assert.equal(grade([{ passed: false }]), 0);
 assert.equal(grade([{ passed: true }]), 100);
 assert.throws(() => grade([]));
});
test('redirect rejects external targets and auth loops', () => {
 for (const value of ['https://evil.com', '//evil.com', '/login', '/register', undefined]) assert.equal(safeRedirectPath(value), null);
 assert.equal(safeRedirectPath('/student'), '/student');
});

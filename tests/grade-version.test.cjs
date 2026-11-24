/* eslint-disable @typescript-eslint/no-require-imports */
const {test}=require('node:test');const assert=require('node:assert/strict');const ts=require('typescript');const fs=require('node:fs');
const js=ts.transpileModule(fs.readFileSync('lib/gradebook.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;const out={};new Function('require','exports',js)(()=>({'prisma':{}}),out);
const day=n=>new Date(2026,0,n);
test('manual score applies only to its graded version',()=>{const attempts=[{status:'GRADED',score:70,createdAt:day(1),version:{number:1}},{status:'GRADED',score:80,createdAt:day(2),version:{number:2}}];assert.equal(out.gradeState(attempts,95,1).score,80);assert.equal(out.gradeState(attempts,95,2).score,95);});

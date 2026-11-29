/* eslint-disable @typescript-eslint/no-require-imports */
const {test} = require('node:test');
const assert = require('node:assert/strict');
const ts = require('typescript');
const fs = require('node:fs');
function load(path, deps) {
 const js = ts.transpileModule(fs.readFileSync(path, 'utf8'), {compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 const result={}; new Function('require','exports',js)(name=>deps[name] ?? (()=>{throw Error(name)})(),result);return result;
}
const date = n => new Date(2026,0,n);
test('reevaluation on newer tests cannot replace the original grade',()=>{
 const {gradeState}=load('lib/gradebook.ts',{'@/lib/prisma':{prisma:{}}});
 const attempts=[
  {status:'GRADED',score:80,createdAt:date(1),version:{number:1},origin:'ORIGINAL'},
  {status:'GRADED',score:100,createdAt:date(2),version:{number:2},origin:'REEVALUATION',sourceSubmissionId:'old'},
 ];
 const result=gradeState(attempts);
 assert.equal(result.score,80);assert.equal(result.version,1);assert.equal(result.mixedVersions,true);
});
test('historical unknown version retains its recorded score without assigning tests',()=>{
 const {gradeState}=load('lib/gradebook.ts',{'@/lib/prisma':{prisma:{}}});
 const result=gradeState([{status:'GRADED',score:65,createdAt:date(1),version:null,origin:'LEGACY_UNKNOWN'}]);
 assert.equal(result.score,65);assert.equal(result.version,null);
});
test('recheck keeps version and source while old score remains',async()=>{
 let created;const versions=[];const updates=[];
 const prisma={submission:{findUnique:async()=>({assignmentId:'a',studentId:'u',kind:'SUBMISSION',status:'GRADED',code:'print(1)',versionId:'v1',sourceSubmissionId:null}),create:async x=>(created=x.data,{id:'new'}),update:async x=>updates.push(x)},assignment:{findFirst:async()=>({classroomId:'c'})},assignmentVersion:{findFirst:async x=>(versions.push(x),{id:'v1',tests:[{input:'',expected:'1',hidden:false}]})}};
 const {regrade}=load('lib/gradebook-actions.ts',{'next/cache':{revalidatePath:()=>{}},'next/navigation':{redirect:()=>{}},'@/lib/auth-session':{requireRole:async()=>({user:{id:'t'}})},'@/lib/prisma':{prisma},'@/lib/gradebook':{gradeState:()=>({version:1})},'@/lib/python-runner':{runPythonBatch:async(_code,inputs)=>inputs.map(()=>({exitCode:0,stdout:'1',stderr:'',outputLimitExceeded:false}))},'@/lib/grading':{grade:()=>100,normalizeOutput:x=>x}});
 const form=new FormData();form.set('submissionId','old');await regrade(form);
 assert.deepEqual(versions[0].where,{id:'v1',assignmentId:'a'});
 assert.equal(created.origin,'RECHECK');assert.equal(created.sourceSubmissionId,'old');assert.equal(created.versionId,'v1');assert.equal(updates[0].data.status,'GRADED');
});

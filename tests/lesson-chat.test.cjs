/* eslint-disable @typescript-eslint/no-require-imports */
const {test}=require('node:test');const assert=require('node:assert/strict');const ts=require('typescript');const fs=require('node:fs');
function load(file,deps){const out={};new Function('require','exports',ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText)(n=>deps[n],out);return out;}
const blocks=load('lib/lesson-blocks.ts',{'zod':require('zod')});const chat=load('lib/lesson-chat.ts',{'zod':require('zod'),'@/lib/lesson-blocks':blocks});
function action(count,check){return load('lib/lesson-chat-actions.ts',{'zod':require('zod'),'@/lib/lesson-chat':chat,'@/lib/auth-session':{requireRole:async()=>({user:{id:'owner'}})},'@/lib/prisma':{prisma:{learningLesson:{updateMany:async q=>{check(q);return {count};}}}}});}
test('chat persistence isolates ownership and advances independent revision',async()=>{let query;const a=action(1,q=>query=q);assert.deepEqual(await a.saveLessonChat({id:'lesson',revision:2,chat:[]}),{revision:3});assert.equal(query.where.module.teacherId,'owner');assert.equal(query.where.chatRevision,2);assert.equal(query.data.revision,undefined);});
test('stale or foreign chat cannot overwrite existing conversation',async()=>{await assert.rejects(action(0,()=>{}).saveLessonChat({id:'lesson',revision:2,chat:[]}));});

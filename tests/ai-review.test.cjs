/* eslint-disable @typescript-eslint/no-require-imports */
const {test}=require('node:test');
const assert=require('node:assert/strict');
const ts=require('typescript');
const fs=require('node:fs');
function load(file,deps){const out={};new Function('require','exports',ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText)(name=>deps[name],out);return out;}
test('AI review receives teacher criteria and previous attempt without hidden answers or personal data',async()=>{
 const blocks=load('lib/lesson-blocks.ts',{'zod':require('zod')});let received;
 const submission={id:'s',assignmentId:'a',studentId:'student',status:'GRADED',aiStatus:'PENDING',aiAttempts:0,score:50,code:'print(1)',createdAt:new Date(),assignment:{classroomId:'c',description:'Task'},version:{description:'Task'},results:[{hidden:true,passed:false,input:'SECRET_INPUT',expected:'SECRET_ANSWER',stdout:'SECRET_OUTPUT'},{hidden:false,passed:true,input:'2',expected:'2',stdout:'2'}]};
 const prisma={submission:{findFirst:async q=>q.where.id?submission:{code:'print(0)',score:0},updateMany:async()=>({count:1}),update:async()=>({})},classroomLesson:{findMany:async()=>[{title:'Lesson',blocks:[{id:'task',type:'code',assignmentId:'a',title:'Task',description:'Task',starterCode:'',referenceCode:'SECRET_REFERENCE',criteria:'Use a loop',tests:[{input:'SECRET_INPUT',expected:'SECRET_ANSWER',hidden:true}]}]}]}};
 const route=load('app/api/submissions/[id]/analysis/route.ts',{'next/headers':{headers:async()=>new Headers()},'@/lib/auth':{auth:{api:{getSession:async()=>({user:{id:'student',role:'STUDENT',email:'PRIVATE_EMAIL'}})}}},'@/lib/prisma':{prisma},'@/lib/lesson-blocks':blocks,'@/lib/ai-feedback':{PROMPT_VERSION:'test',feedback:async(...args)=>{received=args;return {strengths:[],problems:[],explanation:'Explain',nextStep:'Try'};}}});
 const oldKey=process.env.OPENAI_API_KEY,oldModel=process.env.OPENAI_MODEL;process.env.OPENAI_API_KEY='test';process.env.OPENAI_MODEL='test';
 try{const response=await route.POST(new Request('http://localhost/api',{method:'POST',headers:{origin:'http://localhost'}}),{params:Promise.resolve({id:'s'})});assert.equal(response.status,200);const serialized=JSON.stringify(received);for(const value of ['SECRET_INPUT','SECRET_ANSWER','SECRET_OUTPUT','SECRET_REFERENCE','PRIVATE_EMAIL'])assert.ok(!serialized.includes(value));assert.equal(received[4].criteria,'Use a loop');assert.equal(received[4].previousAttempt.score,0);assert.deepEqual(received[3][0],{hidden:true,passed:false});}finally{if(oldKey===undefined)delete process.env.OPENAI_API_KEY;else process.env.OPENAI_API_KEY=oldKey;if(oldModel===undefined)delete process.env.OPENAI_MODEL;else process.env.OPENAI_MODEL=oldModel;}
});
test('AI feedback accepts legacy reports and validates criterion verdicts',()=>{
 const {FeedbackSchema}=load('lib/ai-feedback.ts',{'server-only':{},'zod':require('zod')});
 const legacy={strengths:[],problems:[],explanation:'Explanation',nextStep:'Next'};
 assert.deepEqual(FeedbackSchema.parse(legacy).criteria,[]);
 assert.equal(FeedbackSchema.safeParse({...legacy,criteria:[{criterion:'Loop',verdict:'invented',evidence:'x',suggestion:'y'}]}).success,false);
});

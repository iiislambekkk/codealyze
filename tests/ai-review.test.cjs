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

test('rubric keeps teacher criteria in order and cites only existing nonblank source lines',()=>{
 const {matchRubric}=load('lib/ai-feedback.ts',{'server-only':{},'zod':require('zod')});
 const item=(criterionIndex,verdict,lineNumbers)=>({criterionIndex,verdict,lineNumbers,evidence:'Evidence',suggestion:'Suggestion'});
 const report=matchRubric({strengths:[],problems:[],explanation:'Explanation',nextStep:'Next',criteria:[
  item(2,'met',[2,99,-1]),item(1,'partial',[3,1,3,2]),item(12,'met',[1]),
 ]},['Reads input','Uses a loop','Formats output'],['a = input()','','print(a)']);
 assert.deepEqual(report.criteria.map(({criterion,verdict,lineNumbers})=>({criterion,verdict,lineNumbers})),[
  {criterion:'Reads input',verdict:'partial',lineNumbers:[1,3]},
  {criterion:'Uses a loop',verdict:'unknown',lineNumbers:[]},
  {criterion:'Formats output',verdict:'unknown',lineNumbers:[]},
 ]);
});

test('updating a published rubric resets only its version’s analysis and preserves grades',async()=>{
 const rubric=load('lib/rubric.ts',{});
 const updated=[];
 const tx={
  $executeRaw:async()=>0,
  assignment:{findFirst:async({where})=>where.classroom.teacherId==='teacher'&&where.publishedVersionId==='v1'?{draftRevision:3,rubric:null}:null,update:async query=>{updated.push(query);}},
  assignmentVersion:{findFirst:async()=>({rubric:null}),update:async query=>{updated.push(query);}},
  submission:{updateMany:async query=>{updated.push(query);}},
 };
 const {savePublishedRubric}=load('lib/rubric-actions.ts',{'zod':require('zod'),'next/cache':{revalidatePath(){}},'@/lib/auth-session':{requireRole:async()=>({user:{id:'teacher'}})},'@/lib/prisma':{prisma:{$transaction:async cb=>cb(tx)}},'@/lib/rubric':rubric});
 const form=new FormData();
 form.set('id','assignment');form.set('versionId','v1');form.set('expectedRevision','2');form.set('rubric',' Reads input \r\n\r\n Prints the result ');
 assert.ok((await savePublishedRubric({},form)).error);
 assert.equal(updated.length,0);
 form.set('expectedRevision','3');
 assert.equal((await savePublishedRubric({},form)).revision,4);
 assert.equal(updated[0].data.rubric,'Reads input\nPrints the result');
 assert.deepEqual(updated[2].where,{assignmentId:'assignment',versionId:'v1'});
 assert.equal(updated[2].data.aiStatus,'PENDING');
 for(const field of ['score','results','versionId'])assert.ok(!(field in updated[2].data));
});

test('teacher analysis is available only for submitted work in their class',async()=>{
 let teacherId='other-teacher';
 let kind='SUBMISSION';
 const submission={id:'s',kind,aiStatus:'READY',feedback:'saved',status:'GRADED'};
 const prisma={submission:{findFirst:async({where})=>{
  assert.equal(where.id,'s');
  return where.kind===kind&&where.assignment.classroom.teacherId===teacherId?submission:null;
 }}};
 const route=load('app/api/submissions/[id]/analysis/route.ts',{'next/headers':{headers:async()=>new Headers()},'@/lib/auth':{auth:{api:{getSession:async()=>({user:{id:'owner',role:'TEACHER'}})}}},'@/lib/prisma':{prisma},'@/lib/lesson-blocks':{},'@/lib/ai-feedback':{}});
 const params={params:Promise.resolve({id:'s'})};
 const post=new Request('http://localhost/api',{method:'POST',headers:{origin:'http://localhost'}});
 assert.equal((await route.POST(post,params)).status,404);
 assert.equal((await route.GET(new Request(post.url),params)).status,404);
 teacherId='owner';
 kind='PRACTICE';
 assert.equal((await route.POST(post,params)).status,404);
 kind='SUBMISSION';
 assert.deepEqual(await (await route.POST(post,params)).json(),{aiStatus:'READY',feedback:'saved'});
 const loopback = new Request('http://localhost:3666/api',{method:'POST',headers:{host:'127.0.0.1:3666',origin:'http://127.0.0.1:3666'}});
 assert.equal((await route.POST(loopback,params)).status,200);
 const otherOrigin = new Request(loopback.url,{method:'POST',headers:{host:'127.0.0.1:3666',origin:'http://localhost:3666'}});
 assert.equal((await route.POST(otherOrigin,params)).status,403);
 assert.deepEqual(await (await route.GET(new Request(post.url),params)).json(),{aiStatus:'READY',feedback:'saved'});
});

test('assessment compares matching test positions and preserves the denominator for partial history',()=>{
 const {assessedTests,compareTests,difficultTests,testIssue}=load('lib/assessment.ts',{});
 const previous=assessedTests([{passed:false,kind:'timeout'},null,{passed:true,hidden:true}]);
 const current=assessedTests([{passed:true},{passed:false,kind:'wrong_answer'},{passed:false,hidden:true,kind:'timeout'}]);
 assert.deepEqual(compareTests(previous,current),{fixed:[1],regressed:[3]});
 assert.equal(testIssue(previous[0]).label,'Превышено время');
 assert.equal(current[2].failure,'unknown');
 assert.deepEqual(difficultTests([previous,current]).map(({number,failed,total})=>[number,failed,total]),[[1,1,2],[2,1,1],[3,1,2]]);
});

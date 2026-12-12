import test from 'node:test';
import assert from 'node:assert/strict';
import { aiOperation } from '../lib/ai.js';
const xml='<mxfile><diagram/></mxfile>',peer={principal:{kind:'owner'}};
function fixture(output=xml,kind='stop'){
  let calls=0;const llm={listProviders:()=>[{id:'p'}],listModels:async()=>[{provider:'p',id:'m',name:'Model'}],async *stream(options){calls++;assert.equal(options.tools,undefined);yield {type:'text-delta',index:0,text:output};yield {type:'finish',reason:{kind}};}};
  const ctx={get:k=>k==='llm'?llm:null},run=(input,p=peer)=>aiOperation(ctx,p,{action:'generate',provider:'p',model:'m',prompt:'flowchart',consent:true,...input});
  return {run,calls:()=>calls};
}
test('AI is explicit, owner-only, model-bound and produces a proposal not a write',async()=>{
  const f=fixture();await assert.rejects(f.run({consent:false}),/consent/);await assert.rejects(f.run({}, {principal:{kind:'viewer'}}),/Owner/);await assert.rejects(f.run({model:'unknown'}),/unavailable/);assert.equal(f.calls(),0);
  const out=await f.run({});assert.deepEqual(out,{kind:'proposal',text:xml});assert.equal(f.calls(),1);
});
test('rejects invalid XML and truncated output; analysis remains plain text',async()=>{
  await assert.rejects(fixture('<html/>').run({}),/safe complete/);
  await assert.rejects(fixture(xml,'max-tokens').run({}),/incomplete/);
  assert.equal((await fixture('Analysis').run({action:'analyze',xml})).kind,'analysis');
});

test('session context is owner-only, live-session scoped, filtered, and does not call LLM',async()=>{
  const messages=[
    {role:'system',content:[{type:'text',text:'SECRET SYSTEM'}]},
    {role:'user',source:{kind:'injected'},content:[{type:'text',text:'SECRET INJECTED'}]},
    {role:'user',source:{kind:'user'},content:[{type:'text',text:'Design a flowchart'},{type:'image',data:'SECRET IMAGE'}]},
    {role:'assistant',content:[{type:'text',text:'Three stages'},{type:'tool-call',input:'SECRET TOOL'}]},
    {role:'user',content:[{type:'tool-result',content:'SECRET RESULT'}]}
  ];
  const ctx={get:k=>k==='sessions'?{get:id=>id==='live'?{deriveMessages:()=>messages}:null}:null};
  const result=await aiOperation(ctx,peer,{action:'context',sessionId:'live'});
  assert.match(result.context,/Design a flowchart/);assert.match(result.context,/Three stages/);assert.doesNotMatch(result.context,/SECRET/);
  await assert.rejects(aiOperation(ctx,{principal:{kind:'viewer'}},{action:'context',sessionId:'live'}),/Owner/);
  await assert.rejects(aiOperation(ctx,peer,{action:'context',sessionId:'other'}),/unavailable/);
  await assert.rejects(fixture().run({sessionContext:'x'.repeat(25000)}),/context exceeds/);
});

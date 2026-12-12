import test from 'node:test';
import assert from 'node:assert/strict';
import {workspaceOperation,workspaceRelative,diagramXml} from '../lib/workspace.js';
const xml='<mxfile><diagram/></mxfile>';
function setup(){
  const files=new Map([['/ws/a.drawio',{xml,version:'1',type:'file'}],['/ws',{type:'directory'}],['/ws/link',{type:'symlink'}]]);
  const resolve=(p,{cwd='/ws'}={})=>({targetKey:p.startsWith('/')?p:cwd+'/'+p});
  const fs={resolve:async(...args)=>resolve(...args),contains:(a,b)=>b.targetKey.startsWith(a.targetKey+'/'),stat:async t=>files.get(t.targetKey),lstat:async p=>files.get(p),readBytes:async t=>Buffer.from(files.get(t.targetKey).xml),writeBytes:async(t,b,g)=>{
    const f=files.get(t.targetKey);
    if(g.kind==='createIfAbsent'?!!f:!f||f.version!==g.version)throw Object.assign(Error('stale'),{code:'FS_STALE_VERSION'});
    const version=String(Number(f?.version||0)+1);files.set(t.targetKey,{type:'file',xml:b.toString(),version});return {version};
  }};
  const ctx={get:k=>({fs,sessions:{get:id=>id==='s'?{}:null},sandboxPolicy:{resolve:()=>({workspaceRoot:'/ws',mode:'workspace-write'})}})[k]};
  const peer={principal:{kind:'owner'}},run=(input,p=peer)=>workspaceOperation(ctx,p,{sessionId:'s',path:'a.drawio',...input});
  return {run,files};
}
test('path guards support Windows and reject traversal and other files',()=>{
  assert.equal(workspaceRelative('C:\\ws','C:\\ws\\a.drawio.xml').relative,'a.drawio.xml');
  for(const p of ['../a.drawio','/other/a.drawio','a.txt','a.drawio:ads','link/../a.drawio'])assert.throws(()=>workspaceRelative('/ws',p));
  assert.equal(diagramXml('<!DOCTYPE x><mxfile/>'),false);
});
test('owner read returns opaque version and guarded write refuses stale version',async()=>{
  const {run,files}=setup(),r=await run({action:'read'});
  assert.equal(r.version,'1');
  const next=await run({action:'save',version:r.version,xml:'<mxfile/>'});
  assert.equal(next.version,'2');
  await assert.rejects(run({action:'save',version:'1',xml}),/stale/);
  assert.equal(files.get('/ws/a.drawio').xml,'<mxfile/>');
  await assert.rejects(run({action:'save',xml}),/Missing version/);
});
test('exclusive create, missing session, non-owner and symlink fail closed',async()=>{
  const {run}=setup();
  await assert.rejects(run({action:'create',xml}),/stale/);
  assert.equal((await run({action:'create',path:'new.drawio',xml})).version,'1');
  await assert.rejects(run({action:'read',sessionId:'unknown'}),/session/);
  await assert.rejects(run({action:'read'}, {principal:{kind:'viewer'}}),/Owner/);
  await assert.rejects(run({action:'create',path:'link/a.drawio',xml}),/regular/);
});

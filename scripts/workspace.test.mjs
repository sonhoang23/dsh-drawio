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
  const peer={principal:{kind:'owner'}},run=(input,p=peer)=>workspaceOperation(ctx,p,{sessionId:'s',path:'a.drawio',workspaceToken:undefined,...input});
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
  const next=await run({action:'save',version:r.version,workspaceToken:r.workspaceToken,xml:'<mxfile/>'});
  assert.equal(next.version,'2');
  await assert.rejects(run({action:'save',version:'1',workspaceToken:r.workspaceToken,xml}),/stale/);
  assert.equal(files.get('/ws/a.drawio').xml,'<mxfile/>');
  await assert.rejects(run({action:'save',xml,workspaceToken:r.workspaceToken}),/Missing version/);
});
test('exclusive create, missing session, non-owner and symlink fail closed',async()=>{
  const {run}=setup();
  await assert.rejects(run({action:'create',path:'/ws/a.drawio',xml}),/stale/);
  assert.equal((await run({action:'create',path:'/ws/new.drawio',xml})).version,'1');
  await assert.rejects(run({action:'read',sessionId:'unknown'}),/session/);
  await assert.rejects(run({action:'read'}, {principal:{kind:'viewer'}}),/Owner/);
  await assert.rejects(run({action:'create',path:'/ws/link/a.drawio',xml}),/regular/);
});

test('reject malformed XML and unsupported entities before filesystem writes',()=>{
  for(const x of ['<mxfile><diagram></mxfile>','<mxfile/> <mxfile/>','<mxfile a="x" a="y"/>','<mxfile>&external;</mxfile>','<mxfile x=no/>','<mxfile><!DOCTYPE x></mxfile>'])assert.equal(diagramXml(x),false,x);
  for(const x of ['<mxfile/>','<?xml version="1.0"?><mxfile><diagram name="A &amp; B">abc</diagram></mxfile>','<mxGraphModel><!-- comment --><root><![CDATA[<x>]]></root></mxGraphModel>'])assert.equal(diagramXml(x),true,x);
});
test('guarded mutation is bound to observed workspace root',async()=>{
  const {run}=setup();
  await assert.rejects(run({action:'save',version:'1',workspaceToken:'wrong',xml}),/root changed/);
  await assert.rejects(run({action:'create',path:'new.drawio',xml}),/root changed/);
});

test('PNG export is exclusive, root-bound and rejects non-PNG data or unsafe paths',async()=>{
  const {run,files}=setup(),r=await run({action:'read'});
  const png='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLbtAAAAABJRU5ErkJggg==';
  const input={action:'exportPng',path:'preview.png',xml:png,workspaceToken:r.workspaceToken};
  await assert.rejects(run({...input,workspaceToken:'bad'}),/root changed/);
  await assert.rejects(run({...input,path:'a.drawio'}),/extension/);
  await assert.rejects(run({...input,xml:'data:image/png;base64,YQ=='}),/PNG/);
  assert.equal((await run(input)).path,'preview.png');
  assert.ok(files.has('/ws/preview.png'));
  await assert.rejects(run(input),/stale/);
});

test('workspace SVG supports a strict passive subset and rejects active or external markup',async()=>{
  const {run,files}=setup(),r=await run({action:'read'});
  const input={action:'exportSvg',path:'preview.svg',workspaceToken:r.workspaceToken};
  const svg='<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><rect width="10" height="10" fill="#fff"/><text x="1" y="2">A &amp; B</text></svg>';
  assert.equal((await run({...input,xml:svg})).path,'preview.svg');
  assert.equal(files.get('/ws/preview.svg').xml,svg);
  await assert.rejects(run({...input,xml:svg}),/stale/);
  for(const xml of ['<svg><script/></svg>','<svg><foreignObject/></svg>','<svg onload="x"/>','<svg><use href="https://external.test/a"/></svg>','<svg><use href="&#x68;ttps://external.test/a"/></svg>','<svg><rect style="fill:url(https://external.test/a)"/></svg>','<svg><rect style="fill:u\\72l(https://external.test/a)"/></svg>','<svg xmlns="http://evil.test"/>','<svg><image href="data:image/svg+xml;base64,AA"/></svg>'])await assert.rejects(run({...input,path:'bad.svg',xml}),/passive/);
});

test('workspace PDF is constructed from bounded JPEG frames, not arbitrary PDF bytes',async()=>{
  const {run,files}=setup(),r=await run({action:'read'});
  const jpeg=Buffer.from([255,216,255,192,0,17,8,0,1,0,1,3,1,17,0,2,17,0,3,17,0,255,217]).toString('base64');
  const input={action:'exportPdf',path:'preview.pdf',workspaceToken:r.workspaceToken,xml:JSON.stringify([{jpeg,width:1,height:1}])};
  const result=await run(input);assert.equal(result.path,'preview.pdf');assert.match(files.get('/ws/preview.pdf').xml,/^%PDF-1.4/);
  await assert.rejects(run(input),/stale/);
  await assert.rejects(run({...input,path:'bad.pdf',xml:'%PDF-1.4'}),/PDF page data/);
  await assert.rejects(run({...input,path:'bad.pdf',xml:JSON.stringify([{jpeg,width:2,height:1}])}),/PDF page data/);
});

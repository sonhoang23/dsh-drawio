import test from 'node:test';
import assert from 'node:assert/strict';
import { crc32 } from 'node:zlib';
import { createHash } from 'node:crypto';
import { createLocalRuntime,SESSION_PATH } from '../lib/editor-host.js';
function archive(){
  const name=Buffer.from('index.html'),data=Buffer.from('<html><script src="js/bootstrap.js"></script></html>'),crc=crc32(data);
  const local=Buffer.alloc(30),central=Buffer.alloc(46),end=Buffer.alloc(22);
  local.writeUInt32LE(0x04034b50);local.writeUInt16LE(20,4);local.writeUInt32LE(crc,14);local.writeUInt32LE(data.length,18);local.writeUInt32LE(data.length,22);local.writeUInt16LE(name.length,26);
  central.writeUInt32LE(0x02014b50);central.writeUInt16LE(20,6);central.writeUInt32LE(crc,16);central.writeUInt32LE(data.length,20);central.writeUInt32LE(data.length,24);central.writeUInt16LE(name.length,28);
  end.writeUInt32LE(0x06054b50);end.writeUInt16LE(1,8);end.writeUInt16LE(1,10);end.writeUInt32LE(central.length+name.length,12);end.writeUInt32LE(local.length+name.length+data.length,16);
  return Buffer.concat([local,name,data,central,name,end]);
}
function setup(){
  const bytes=archive(),lock={version:'v32.8.3',size:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex')};
  let time=0,loadCount=0;
  const r=createLocalRuntime({lock,loadArchive:async()=>{loadCount++;return bytes;},now:()=>time,makeTicket:()=> 'b'.repeat(48)});
  const peer={signal:new AbortController().signal};
  const request=(origin='https://dsh.example',host='dsh.example')=>new Request('http://x'+SESSION_PATH+'?origin='+encodeURIComponent(origin),{headers:{host}});
  const serve=(url,method='GET',host='dsh.example',origin='null')=>r.serve({url,method,headers:{host,origin}});
  return {...r,peer,request,serve,setTime:v=>{time=v;},loads:()=>loadCount};
}
test('issuer requires admitted peer and exact authority before reading archive',async()=>{
  const r=setup();
  assert.equal((await r.issue(r.request(),null)).status,401);
  assert.equal((await r.issue(r.request('https://evil.example'),r.peer)).status,400);
  assert.equal(r.loads(),0);
  const x=await r.issue(r.request(),r.peer);assert.equal(x.status,200);
  const {prefix}=await x.json();assert.ok(prefix.endsWith('/'+'b'.repeat(48)));
  assert.equal(r.loads(),1);
});
test('opaque static capability is scoped by host, path, method, expiry and origin',async()=>{
  const r=setup(),{prefix}=await (await r.issue(r.request(),r.peer)).json();
  const path=prefix+'/index.html';
  const ok=await r.serve(path);assert.equal(ok.status,200);
  assert.ok(ok.headers.get('content-security-policy').includes('https://dsh.example'+prefix+'/'));
  assert.equal((await r.serve(path,'GET','evil.example')).status,404);
  assert.equal((await r.serve(path,'POST')).status,405);
  assert.equal((await r.serve(path,'GET','dsh.example','https://evil.example')).status,403);
  assert.equal((await r.serve(prefix+'/WEB-INF/web.xml')).status,404);
  assert.equal((await r.serve(prefix+'/../../../../api')).status,404);
  assert.equal(await r.serve('/api/remote.mux'),null);
  assert.equal(await r.serve(SESSION_PATH),null);
  r.setTime(8*60*60*1000+1);assert.equal((await r.serve(path)).status,404);
});
test('disposing runtime revokes tickets',async()=>{
  const r=setup(),{prefix}=await (await r.issue(r.request(),r.peer)).json();r.dispose();
  assert.equal((await r.serve(prefix+'/index.html')).status,404);
  assert.equal((await r.issue(r.request(),r.peer)).status,401);
});

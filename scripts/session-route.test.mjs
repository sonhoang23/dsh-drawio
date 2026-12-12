import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { apply } from '../lib/index.js';
import { SESSION_PATH } from '../lib/editor-host.js';
import { WORKSPACE_ROUTE } from '../lib/workspace.js';
import { sessionHandler } from '../lib/session-route.js';
test('Host apply registers authenticated handler for both editor bootstrap and workspace, and disposes routes',()=>{
  const routes=new Map(),effects=[];
  apply({webServer:{register(route){assert.equal(route.auth,'required');routes.set(route.path,route);return()=>routes.delete(route.path);}},effect(fn){effects.push(fn());},on(){}});
  assert.equal(typeof routes.get(SESSION_PATH).handler,'function');
  assert.equal(routes.get(SESSION_PATH).resource,undefined);
  assert.equal(typeof routes.get(WORKSPACE_ROUTE).handler,'function');
  for(const off of effects.reverse())off();
  assert.equal(routes.size,0);
});
test('shared endpoint preserves admission, GET bootstrap, POST workspace dispatch and method errors',async()=>{
  let issued=0;const owner={principal:{kind:'owner'},signal:new AbortController().signal};
  const runtime=async()=>({issue:async(req,peer)=>{assert.equal(req.method,'GET');assert.equal(peer,owner);issued++;return new Response(JSON.stringify({prefix:'/fixture'}),{headers:{'Content-Type':'application/json'}});}});
  const server=createServer((req,res)=>{void sessionHandler({get(){throw Error('must not reach fs for invalid requests');}},runtime,req,res,req.headers['x-test-peer']==='owner'?owner:undefined);});
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const url='http://127.0.0.1:'+server.address().port+SESSION_PATH;
  const headers={'x-test-peer':'owner','content-type':'application/json'};
  try{
    const get=await fetch(url,{headers});assert.equal(get.status,200);assert.equal(get.headers.get('x-dsh-drawio-api'),'1');assert.equal((await get.json()).prefix,'/fixture');
    const bad=await fetch(url,{method:'POST',headers,body:'{}'});assert.equal(bad.status,400);assert.equal(bad.headers.get('x-dsh-drawio-api'),'1');assert.equal(issued,1);
    const denied=await fetch(url,{method:'POST',headers:{'content-type':'application/json'},body:'{}'});assert.equal(denied.status,403);
    const wrong=await fetch(url,{method:'PUT',headers});assert.equal(wrong.status,405);assert.match(wrong.headers.get('allow'),/POST/);
    const cross=await fetch(url,{method:'POST',headers:{...headers,'sec-fetch-site':'cross-site'},body:'{}'});assert.equal(cross.status,403);
  }finally{server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
});

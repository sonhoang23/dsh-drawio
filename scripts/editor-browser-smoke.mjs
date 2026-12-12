// Test-only HTTP fixture; production still uses the existing DSH listener.
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import assert from 'node:assert/strict';
import { chromium, webkit, devices } from 'playwright-core';
import { verifyArchive,readArchive,extractEntry } from './editor-archive.mjs';
import { createEditorResource } from '../lib/editor-resource.js';
import { injectLocalBridge,localEditorUrl } from '../lib/editor-bridge.js';
const lock=JSON.parse(await readFile(new URL('../editor-lock.json',import.meta.url),'utf8'));
const bytes=await readFile(new URL('../.editor-cache/draw.war',import.meta.url));
verifyArchive(bytes,lock);
const entries=readArchive(bytes),extract=e=>extractEntry(bytes,e);
const original=extract(entries.find(e=>e.path==='index.html')).toString('utf8');
const candidate=createEditorResource({lock,entries,extract,indexHtml:injectLocalBridge(original)});
const nonce=randomBytes(24).toString('hex'),src=localEditorUrl(candidate.prefix,nonce);
const diagram='<mxfile><diagram id="fixture" name="Page-1"><mxGraphModel><root><mxCell id="0"/><mxCell id="1" parent="0"/><mxCell id="2" value="DSH_TEST_NODE" vertex="1" parent="1"><mxGeometry x="20" y="20" width="100" height="40" as="geometry"/></mxCell></root></mxGraphModel></diagram></mxfile>';
const parentHtml='<!doctype html><html><body><script>localStorage.setItem("fixture-secret","test-only");window.logs=[];window.state={};const frame=document.createElement("iframe");frame.sandbox="allow-scripts";frame.style="width:1000px;height:750px";const nonce='+JSON.stringify(nonce)+',xml='+JSON.stringify(diagram)+';let port,init=false,loaded=false;function start(){if(port&&init&&!loaded){loaded=true;port.postMessage(JSON.stringify({action:"load",xml,autosave:1,title:"fixture.drawio"}));}}window.addEventListener("message",e=>{if(e.source!==frame.contentWindow||e.origin!=="null")return;let data=e.data;if(data&&data.kind==="dsh-drawio:local-bridge-v1"&&data.nonce===nonce&&e.ports.length===1&&!port){port=e.ports[0];window.state.handshake=true;start();return;}if(typeof data==="string"){try{data=JSON.parse(data);}catch{return;}}if(!data||!data.event)return;window.logs.push(data.event);if(data.event==="init"){init=true;start();}if(data.event==="load"&&port){window.state.loaded=true;port.postMessage(JSON.stringify({action:"export",format:"xml"}));}if(data.event==="export"&&data.format==="xml"&&port){window.state.xml=data.xml;port.postMessage(JSON.stringify({action:"export",format:"png",currentPage:true}));}if(data.event==="export"&&data.format==="png"){window.state.png=data.data;port.postMessage(JSON.stringify({action:"export",format:"svg",asText:true}));}if(data.event==="export"&&data.format==="svg"){window.state.svg=data.data;}});frame.src='+JSON.stringify(src)+';document.body.appendChild(frame);</script></body></html>';
let privateHits=0;
const server=createServer(async(req,res)=>{
  try{
    if(req.url==='/'){res.writeHead(200,{'Content-Type':'text/html'});res.end(parentHtml);return;}
    if(req.url==='/private'){privateHits++;res.writeHead(200);res.end('test-only');return;}
    const url='http://'+req.headers.host+req.url;
    const out=await candidate.resource(new Request(url,{method:req.method}));
    res.writeHead(out.status,Object.fromEntries(out.headers));res.end(Buffer.from(await out.arrayBuffer()));
  }catch{res.writeHead(500);res.end();}
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const origin='http://127.0.0.1:'+server.address().port;
let browser;
try{
  const safari=process.env.DSH_BROWSER==='webkit';
  browser=safari?await webkit.launch({headless:true}):await chromium.launch({headless:true,executablePath:execFileSync('which',['google-chrome'],{encoding:'utf8'}).trim(),args:['--no-sandbox']});
  const page=await browser.newPage(safari?devices['iPhone 13']:{}),unexpected=[],messages=[],missing=[];
  let retryInjected=false,retrySeen=false;
  page.on('console',m=>{if(m.type()==='error'||m.type()==='warning')messages.push(m.text());});
  page.on('pageerror',e=>messages.push(String(e)));
  page.on('response',r=>{if(r.status()>=400)missing.push(r.status()+' '+r.url());});
  await page.route('**/*',route=>{const url=route.request().url();if(url.startsWith(origin+'/')&&new URL(url).pathname.endsWith('/js/stencils.min.js')){
    if(new URL(url).searchParams.get('dshRetry')==='1')retrySeen=true;
    else if(!retryInjected){retryInjected=true;return route.abort();}
  }if(url.startsWith(origin+'/')||url.startsWith('data:')||url.startsWith('blob:'))return route.continue();unexpected.push(url);return route.abort();});
  await page.goto(origin);
  try {
    await page.waitForFunction(()=>typeof window.state.xml==='string'&&typeof window.state.png==='string'&&typeof window.state.svg==='string',{},{timeout:45000});
    const state=await page.evaluate(()=>window.state);
    assert.equal(state.handshake,true);assert.equal(state.loaded,true);assert.match(state.xml,/mxfile|mxGraphModel/);assert.match(state.png,/^data:image\/png;base64,/);assert.match(state.svg,/<svg\b/);
    const frame=page.frames().find(f=>f.url().includes(candidate.prefix));
    assert.ok(frame);
    const isolation=await frame.evaluate(async()=>{
      let parentBlocked=false,storageBlocked=false,fetchBlocked=false;
      try{void parent.document.body;}catch{parentBlocked=true;}
      try{void localStorage.getItem('fixture-secret');}catch{storageBlocked=true;}
      try{await fetch('/private');}catch{fetchBlocked=true;}
      return {parentBlocked,storageBlocked,fetchBlocked};
    });
    assert.deepEqual(isolation,{parentBlocked:true,storageBlocked:true,fetchBlocked:true});
    assert.equal(privateHits,0);assert.deepEqual(unexpected,[]);
    assert.equal(retryInjected,true);assert.equal(retrySeen,true);
    console.log('Real upstream XML load/export, bounded script retry and opaque frame isolation passed in '+(safari?'WebKit iPhone emulation':'Chromium')+'.');
  }finally{
    console.log(JSON.stringify({events:await page.evaluate(()=>window.logs),missing:missing.slice(0,30),externalRequests:unexpected.slice(0,20),browserDiagnostics:messages.slice(0,30)},null,2));
  }
}finally{if(browser)await browser.close();await new Promise(resolve=>server.close(resolve));}

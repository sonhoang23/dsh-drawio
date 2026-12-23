// End-to-end production client + upstream runtime on a CI-only DSH contract fixture.
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { execFileSync } from 'node:child_process';
import assert from 'node:assert/strict';
import { inflateRawSync } from 'node:zlib';
import { chromium, webkit, devices } from 'playwright-core';
import { createLocalRuntime,SESSION_PATH } from '../lib/editor-host.js';
import { WORKSPACE_ROUTE } from '../lib/workspace.js';
import { sessionHandler } from '../lib/session-route.js';
const lock=JSON.parse(await readFile(new URL('../editor-lock.json',import.meta.url),'utf8'));
const war=await readFile(new URL('../.editor-cache/draw.war',import.meta.url));
const runtime=createLocalRuntime({lock,loadArchive:async()=>war});
const peer={principal:{kind:'owner'},signal:new AbortController().signal};
const diagram='<mxfile><diagram id="fixture" name="Page-1"><mxGraphModel><root><mxCell id="0"/><mxCell id="1" parent="0"/><object id="2" label="DSH_TEST_NODE"><mxCell style="rounded=1;fillColor=#F8CECC;fontColor=#333333;" vertex="1" parent="1"><mxGeometry x="20" y="20" width="100" height="40" as="geometry"/></mxCell></object></root></mxGraphModel></diagram><diagram id="fixture2" name="Page-2"><mxGraphModel><root><mxCell id="0"/><mxCell id="1" parent="0"/><mxCell id="3" value="DSH_SECOND_PAGE" vertex="1" parent="1"><mxGeometry x="20" y="20" width="100" height="40" as="geometry"/></mxCell></root></mxGraphModel></diagram></mxfile>';
const files=new Map([['/ws',{type:'directory'}],['/ws/fixture.drawio',{type:'file',xml:diagram,version:'v1'}]]);
const longLineDiagram=diagram.replace('<mxfile>','<mxfile><!--'+'A'.repeat(173581)+'-->');
files.set('/ws/long-line.drawio',{type:'file',xml:longLineDiagram,version:'v1'});
let writes=0,rawReads=0;
const fs={
  resolve:async(p,{cwd='/ws'}={})=>({targetKey:p.startsWith('/')?p:cwd+'/'+p}),
  stat:async t=>files.get(t.targetKey),lstat:async p=>files.get(p),
  contains:(a,b)=>b.targetKey.startsWith(a.targetKey+'/'),
  readBytes:async t=>Buffer.from(files.get(t.targetKey).xml),
  writeBytes:async(t,b,g)=>{const f=files.get(t.targetKey);if(g.kind==='createIfAbsent'?!!f:!f||g.version!==f.version)throw Object.assign(Error('stale'),{code:'FS_STALE_VERSION'});writes++;const version='v'+(writes+1);files.set(t.targetKey,{type:'file',xml:b.toString(),version});return {version};}
};
const ctx={get:k=>({fs,sessions:{get:id=>id==='fixture'?{}:undefined},sandboxPolicy:{resolve:()=>({workspaceRoot:'/ws',mode:'workspace-write'})}})[k]};
const assets=new Map();
for(const [route,file] of [['/react.js','../node_modules/react/umd/react.production.min.js'],['/react-dom.js','../node_modules/react-dom/umd/react-dom.production.min.js'],['/client.js','../lib/client.js']])assets.set(route,await readFile(new URL(file,import.meta.url)));
const html='<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body{margin:0;height:100%;width:100%;overflow:hidden}#app{width:75%;height:70%;overflow:hidden}@media(max-width:600px){#app{width:100%}}</style></head><body><div id="app"></div><script src="/react.js"></script><script src="/react-dom.js"></script><script>window.opened=[];window.__ModuleLoader__={load(r){window.plugin=r.factory(()=>React)}};</script><script src="/client.js"></script><script>let viewer;const service={registerTab(){return()=>{}},registerFileViewer(d){viewer=d;return()=>{}},registerFileAction(){return()=>{}},openFile(scope,path){window.opened.push(path)},hostRouteUrl(path){return new URL(path,location.origin+"/").href}};window.plugin.__test.registerWorkbench(service);ReactDOM.createRoot(document.getElementById("app")).render(React.createElement(viewer.component,{scope:{sessionId:"fixture",cwd:"/ws"},path:location.search?"/ws/long-line.drawio":"/ws/fixture.drawio",title:location.search?"long-line.drawio":"fixture.drawio",content:location.search?undefined:'+JSON.stringify(diagram)+',largeFile:location.search?{size:174000,reason:"line"}:undefined}));</script></body></html>';
const server=createServer(async(req,res)=>{
  const reply=(status,data)=>{res.writeHead(status,{'Content-Type':'application/json'});res.end(JSON.stringify(data));};
  try{
    if(req.url==='/'||req.url==='/?fallback=1'){res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});res.end(html);return;}
    if(assets.has(req.url)){res.writeHead(200,{'Content-Type':'text/javascript; charset=utf-8'});res.end(assets.get(req.url));return;}
    const url='http://'+req.headers.host+req.url;
    if(new URL(url).pathname===SESSION_PATH){
      // Model an installed Host where the separate workspace route is absent.
      // In the fallback-only browser scenario, the POST route is unavailable.
      if(req.method==='POST'&&req.headers.referer?.includes('fallback=1')){res.writeHead(405);res.end();return;}
      await sessionHandler(ctx,async()=>runtime,req,res,peer);return;
    }
    if(new URL(url).pathname==='/sidebar/file'){const q=new URL(url).searchParams;if(req.method!=='GET'||q.get('sessionId')!=='fixture'||q.get('path')!=='/ws/long-line.drawio'){reply(403,{});return;}rawReads++;res.writeHead(200,{'Content-Type':'application/octet-stream','Content-Length':Buffer.byteLength(longLineDiagram)});res.end(longLineDiagram);return;}
    if(req.url===WORKSPACE_ROUTE){res.writeHead(req.method==='POST'?405:404);res.end();return;}
    const out=await runtime.serve({url:req.url,method:req.method,headers:req.headers});
    if(!out){res.writeHead(404);res.end();return;}
    res.writeHead(out.status,Object.fromEntries(out.headers));res.end(Buffer.from(await out.arrayBuffer()));
  }catch(e){reply(500,{error:String(e)});}
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const origin='http://127.0.0.1:'+server.address().port;
let browser;
try{
  const safari=process.env.DSH_BROWSER==='webkit';
  browser=safari?await webkit.launch({headless:true}):await chromium.launch({headless:true,executablePath:execFileSync('which',['google-chrome'],{encoding:'utf8'}).trim(),args:['--no-sandbox']});
  for(const mobile of safari?[true]:[false,true]){
    const context=await browser.newContext(safari?devices['iPhone 13']:mobile?{viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2}:{viewport:{width:1280,height:900}});
    const page=await context.newPage(),errors=[],external=[],diagnostics=[],responses=[];
    page.on('pageerror',e=>errors.push(String(e)));
    page.on('console',m=>{if(m.type()==='error'||m.type()==='warning')diagnostics.push(m.text());});
    page.on('response',r=>{if(r.status()>=400)responses.push(r.status()+' '+new URL(r.url()).pathname);});
    page.on('dialog',async d=>{await d.accept(d.type()==='prompt'?(d.message().includes('PDF')?'fixture-preview.pdf':d.message().includes('PNG')?'fixture-preview.png':'fixture-copy.drawio'):undefined);});
    await page.route('**/*',r=>{const u=r.request().url();if(u.startsWith(origin+'/')||u.startsWith('data:')||u.startsWith('blob:'))return r.continue();external.push(u);return r.abort();});
    try{
      await page.goto(origin);
      await page.getByText('Editor nội bộ sẵn sàng',{exact:false}).waitFor({timeout:45000});
      await page.waitForFunction(()=>Object.keys(sessionStorage).some(k=>k.startsWith('dsh-drawio:view:')&&JSON.parse(sessionStorage.getItem(k))?.scroll),{},{timeout:15000});
      await page.getByRole('button',{name:'Công cụ',exact:true}).click();
      const zoomBefore=await page.evaluate(()=>JSON.parse(sessionStorage.getItem(Object.keys(sessionStorage).find(k=>k.startsWith('dsh-drawio:view:')))).scale);
      await page.getByRole('button',{name:'Zoom +',exact:true}).click();
      await page.waitForFunction(before=>Object.keys(sessionStorage).some(k=>k.startsWith('dsh-drawio:view:')&&JSON.parse(sessionStorage.getItem(k)).scale!==before),zoomBefore,{timeout:15000});
      await page.getByRole('button',{name:'Công cụ',exact:true}).click();
      await page.getByRole('button',{name:'Style',exact:true}).click();
      await page.getByLabel('Chế độ màu').selectOption('uniform');
      await page.getByText('Thay đổi: 1 node',{exact:false}).waitFor({timeout:20000});
      if(!mobile){await page.getByRole('button',{name:'Xem trước',exact:true}).click();await page.getByRole('button',{name:'So sánh',exact:true}).click();await page.getByRole('img',{name:'Trước',exact:true}).waitFor({timeout:45000});await page.getByRole('img',{name:'Sau',exact:true}).waitFor({timeout:45000});const pair=await page.locator('.dsh-style-compare img').evaluateAll(images=>Promise.all(images.map(async img=>{await img.decode();const c=document.createElement('canvas');c.width=256;c.height=256;const ctx=c.getContext('2d');ctx.drawImage(img,0,0,256,256);return Array.from(ctx.getImageData(0,0,256,256).data);})));assert.notDeepEqual(pair[0],pair[1]);await page.getByRole('button',{name:'Rộng hơn',exact:true}).click();assert.equal(await page.locator('.dsh-style-inspector').isVisible(),false);await page.getByRole('button',{name:'Hiện Style',exact:true}).click();await page.getByRole('button',{name:'Đóng xem trước',exact:true}).click();}
      await page.getByRole('button',{name:'Áp dụng style',exact:true}).click();
      await page.getByText('Đã áp dụng style cho',{exact:false}).waitFor({timeout:20000});
      await page.getByRole('button',{name:'Style',exact:true}).click();
      const count=writes;
      await page.getByRole('button',{name:'Lưu',exact:true}).click();
      await page.waitForFunction(()=>document.body.innerText.includes('Đã lưu workspace'),{},{timeout:20000});
      assert.equal(writes,count+1);
      const saved=files.get('/ws/fixture.drawio').xml;
      const compressed=/<diagram\b[^>]*>([A-Za-z0-9+/=]+)<\/diagram>/.exec(saved);
      const decoded=compressed?decodeURIComponent(inflateRawSync(Buffer.from(compressed[1],'base64')).toString()):saved;
      assert.match(decoded,/DSH_TEST_NODE/);assert.match(decoded,/fillColor=#DAE8FC/i);
      const pages=[...saved.matchAll(/<diagram\b[^>]*>([A-Za-z0-9+/=]+)<\/diagram>/g)];
      assert.match(pages.length?pages.map(p=>decodeURIComponent(inflateRawSync(Buffer.from(p[1],'base64')).toString())).join('\n'):saved,/DSH_SECOND_PAGE/);
      const box=await page.locator('iframe').boundingBox();assert.ok(box&&box.height>200&&box.width>200);
      if(!mobile){
        await page.getByRole('button',{name:'Xuất',exact:true}).click();
        await page.getByRole('button',{name:'PNG vào workspace (+48px lề)',exact:true}).click();
        await page.getByText('Đã xuất PNG vào workspace:',{exact:false}).waitFor({timeout:20000});
        assert.ok(files.has('/ws/fixture-preview.png'));
        const downloading=page.waitForEvent('download',{timeout:30000});
        await page.getByRole('button',{name:'PDF A4',exact:true}).click();
        const pdf=await downloading;
        assert.equal(pdf.suggestedFilename(),'fixture.pdf');
        const pdfBytes=await readFile(await pdf.path());assert.match(pdfBytes.subarray(0,8).toString(),/^%PDF-1\.4/);
        assert.ok(pdfBytes.toString('latin1').includes('%%EOF'));
        const allDownload=page.waitForEvent('download',{timeout:60000});
        await page.getByRole('button',{name:'PDF tất cả trang',exact:true}).click();
        const allPdf=await allDownload;assert.equal(allPdf.suggestedFilename(),'fixture-all.pdf');
        assert.match((await readFile(await allPdf.path())).toString('latin1'),/\/Count 2/);
        await page.getByRole('button',{name:'PDF vào workspace',exact:true}).click();
        await page.getByText('Đã xuất PDF vào workspace:',{exact:false}).waitFor({timeout:60000});
        assert.match(files.get('/ws/fixture-preview.pdf').xml,/\/Count 2/);
        await page.getByRole('button',{name:'Xuất',exact:true}).click();
        await page.getByRole('button',{name:'Tài liệu',exact:true}).click();
        await page.getByRole('button',{name:'Ảnh xem trước',exact:true}).click();
        await page.getByRole('img',{name:'Ảnh xem trước trang hiện tại'}).waitFor({timeout:20000});
        await page.waitForFunction(()=>[...document.images].some(i=>i.alt==='Ảnh xem trước trang hiện tại'&&i.naturalWidth>0));
        await page.getByRole('button',{name:'Tài liệu',exact:true}).click();
        await page.getByRole('button',{name:'Save As',exact:true}).click();
        await page.waitForFunction(()=>window.opened.includes('fixture-copy.drawio'),{},{timeout:20000});
        assert.ok(files.has('/ws/fixture-copy.drawio'));
        files.set('/ws/fixture.drawio',{type:'file',xml:diagram,version:'external'});
        await page.getByRole('button',{name:'Lưu',exact:true}).click();
        await page.getByText('Xung đột:',{exact:false}).waitFor({timeout:20000});
        assert.equal(files.get('/ws/fixture.drawio').version,'external');
      }
      const beforeFull=await page.locator('iframe').boundingBox();
      await page.getByRole('button',{name:'Toàn màn hình',exact:true}).click();
      await page.getByRole('button',{name:'Thu nhỏ',exact:true}).waitFor();
      const full=await page.locator('iframe').boundingBox();
      console.log(JSON.stringify({mobile,beforeFull,full,viewport:page.viewportSize()}));
      assert.ok(full&&beforeFull&&full.height>beforeFull.height+50,'fullscreen must enlarge the canvas relative to the current constrained panel');
      assert.ok(full.width>=page.viewportSize().width-20,'fullscreen must occupy the viewport width');
      assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
      console.log('Production client '+(mobile?(safari?'iPhone WebKit emulation':'mobile Chromium emulation'):'desktop Chromium')+' fixture passed');
    }catch(e){console.log(JSON.stringify({mobile,text:await page.locator('body').innerText().catch(()=>''),errors,external,diagnostics:diagnostics.slice(0,40),responses:responses.slice(0,30),frames:page.frames().map(f=>new URL(f.url()).pathname)},null,2));throw e;}finally{await context.close();}
  }
  const fallback=await browser.newContext({viewport:{width:1280,height:900}});
  try{
    const page=await fallback.newPage();const beforeWrites=writes;
    await page.goto(origin+'/?fallback=1');
    await page.getByText('Editor nội bộ sẵn sàng',{exact:false}).waitFor({timeout:45000});
    assert.equal(rawReads,1);assert.equal(writes,beforeWrites);
    await page.getByText('Workspace HTTP 405',{exact:false}).waitFor();
    assert.equal(await page.getByRole('button',{name:'Lưu',exact:true}).count(),0);
    await page.getByRole('button',{name:'Tải bản sao',exact:true}).waitFor();
    console.log('Long-line 405 fallback opens complete XML as copy only');
  }finally{await fallback.close();}
}finally{runtime.dispose();if(browser)await browser.close();await new Promise(resolve=>server.close(resolve));}

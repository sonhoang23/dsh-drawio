import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
const source = readFileSync(new URL('../src/client.js', import.meta.url), 'utf8');
const react = { createElement() { return null; } }, exports = {};
const sandbox = { console, require(id) { assert.equal(id, 'react'); return react; }, exports };
vm.runInNewContext(source, sandbox, { filename: 'src/client.js' });
const api = exports.__test;
test('recognizes XML and rejects non-XML, entities, and oversized inputs', () => {
  assert.ok(api.validXml(api.blank()));
  assert.ok(api.validXml('<?xml version="1.0"?><mxfile/>'));
  assert.ok(api.validXml('<mxGraphModel/>'));
  assert.equal(api.validXml('<!DOCTYPE mxfile><mxfile/>'), false);
  assert.equal(api.validXml('<mxfile><!ENTITY x "y"></mxfile>'), false);
  assert.equal(api.validXml('<script/>'), false);
  assert.equal(api.validXml('x'.repeat(api.LIMIT + 1)), false);
});
test('normalizes unsafe names', () => {
  assert.equal(api.safeName('../hello.xml'), 'hello.drawio');
  assert.equal(api.safeName('test.drawio'), 'test.drawio');
  assert.equal(api.safeName(''), 'diagram.drawio');
  assert.equal(api.safeName('a:b.xml'), 'a_b.drawio');
});
test('PNG safety margin adds bounded white padding without changing source data',async()=>{
  let revoked=0,rendered,drawn;
  sandbox.URL={createObjectURL:()=> 'blob:fixture',revokeObjectURL:()=>{revoked++;}};
  sandbox.Image=class{naturalWidth=100;naturalHeight=60;set src(value){assert.equal(value,'blob:fixture');this.onload();}};
  sandbox.document={createElement(name){assert.equal(name,'canvas');return {width:0,height:0,getContext(){return {fillStyle:'',fillRect(...args){rendered={fillStyle:this.fillStyle,fillRect:args};},drawImage(...args){drawn=args;}};},toBlob(callback,type){assert.equal(type,'image/png');rendered={...rendered,width:this.width,height:this.height};callback({size:128,type});}};}};
  const sourcePng={size:1},result=await api.pngWithMargin(sourcePng);
  assert.equal(api.PNG_EXPORT_MARGIN,48);assert.equal(result.size,128);assert.equal(revoked,1);
  assert.equal(rendered.fillStyle,'#fff');assert.deepEqual(rendered.fillRect,[0,0,196,156]);assert.equal(rendered.width,196);assert.equal(rendered.height,156);
  assert.equal(drawn[1],48);assert.equal(drawn[2],48);
});
test('rejects wrong iframe origin, window, events and formats', () => {
  const frame = {}, msg = { origin: api.ORIGIN, source: frame, data: '{"event":"init"}' };
  assert.equal(api.parseEvent(msg, frame).event, 'init');
  assert.equal(api.parseEvent({ ...msg, origin: 'https://evil.example' }, frame), null);
  assert.equal(api.parseEvent({ ...msg, source: {} }, frame), null);
  assert.equal(api.parseEvent({ ...msg, data: '{"event":"unknown"}' }, frame), null);
  assert.equal(api.parseEvent({ ...msg, data: '{broken' }, frame), null);
  assert.equal(api.parseEvent({ ...msg, data: '{"event":"save","xml":123}' }, frame), null);
});
test('built bundle exports a DSH plugin and registers two slots', () => {
  let registration;
  vm.runInNewContext(readFileSync(new URL('../lib/client.js', import.meta.url), 'utf8'),
    { console, window: { __ModuleLoader__: { load(value) { registration = value; } } } });
  assert.equal(registration.id, 'dsh-drawio');
  const plugin = registration.factory(id => { assert.equal(id, 'react'); return react; });
  const names = [], registrations = [];
  plugin.apply({ effect() {}, slots: { inject(name, factory) { names.push(name); [...factory()]; }, register(options, component) { registrations.push({ options, component }); return () => {}; } } });
  assert.deepEqual(names, ['main', 'sidebar.panellist']);
  assert.equal(registrations[0].options.key, 'drawio');
  assert.equal(registrations[1].options.id, 'drawio');
  assert.equal(typeof registrations[0].component, 'function');
  assert.equal(typeof registrations[1].component, 'function');
});
test('manifest and bundle layer are consistent', () => {
  const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
  const patch = readFileSync(new URL('../cordis.patch.yml', import.meta.url), 'utf8');
  assert.equal(pkg.dsh.client.platform, 'web');
  assert.equal(pkg.dsh.bundle.patch, './cordis.patch.yml');
  assert.match(patch, /name: dsh-drawio/);
});

test('registers a visible Better Sidebar studio tab and disposes it', () => {
  let descriptor, disposed = false;
  const off = api.registerWorkbench({ registerTab(value) { descriptor = value; return () => { disposed = true; }; } });
  assert.equal(descriptor.id, 'dsh-drawio:studio');
  assert.equal(descriptor.title, 'Drawio Studio');
  assert.notEqual(descriptor.hidden, true);
  assert.equal(typeof descriptor.component, 'function');
  off(); assert.ok(disposed);
});

test('local client accepts only release-ticket path and exact opaque handshake',()=>{
  const nonce='a'.repeat(48),prefix='/dsh-drawio/runtime/v32.8.3-'+'b'.repeat(64)+'/'+'c'.repeat(48);
  assert.match(api.localUrl(prefix,nonce),/offline=1/);
  assert.throws(()=>api.localUrl('https://embed.diagrams.net',nonce));
  const win={},port={postMessage(){}},msg={origin:'null',source:win,data:{kind:'dsh-drawio:local-bridge-v1',nonce},ports:[port]};
  assert.equal(api.acceptLocalHandshake(msg,win,nonce),port);
  assert.equal(api.acceptLocalHandshake({...msg,origin:'https://evil.example'},win,nonce),null);
  assert.equal(api.acceptLocalHandshake({...msg,data:{...msg.data,nonce:'bad'}},win,nonce),null);
  assert.equal(api.safeName('diagram.drawio.xml'),'diagram.drawio');
  assert.equal(api.validXml('<mxfile>'+ 'é'.repeat(api.LIMIT/2)+'</mxfile>'),false);
  assert.doesNotMatch(source,/embed\.diagrams\.net/);
});

test('workspace viewer uses host fsRead, claims only Draw.io paths and unregisters',()=>{
  const descriptors=[],off=[];
  const dispose=api.registerWorkbench({
    registerTab(d){descriptors.push(d);return ()=>off.push('tab');},
    registerFileViewer(d){descriptors.push(d);return ()=>off.push('viewer');}
  });
  const viewer=descriptors[1];
  assert.equal(viewer.fetchStrategy,'fsRead');
  assert.equal(viewer.exts.join(','),'drawio');
  assert.equal(viewer.detect('/ws/diagram.DRAWIO.XML'),true);
  assert.equal(viewer.detect('/ws/unrelated.xml'),false);
  assert.equal(viewer.detect('/ws/diagram.drawio.bak'),false);
  dispose();dispose();assert.deepEqual(off,['viewer','tab']);
});
test('workspace input preserves host bytes and refuses absent, invalid and oversized content',()=>{
  const xml=api.blank();
  assert.equal(api.workspaceInput({path:'/ws/diagram.drawio',content:xml}).xml,xml);
  assert.equal(api.workspaceInput({path:'/ws/diagram.drawio.xml',content:xml}).name,'diagram.drawio');
  for(const p of [{path:'diagram.drawio'},{path:'diagram.drawio',content:'<script/>'},{path:'diagram.drawio',content:xml,largeFile:{size:1}},{path:'diagram.drawio',content:xml,size:api.LIMIT+1},{path:'unrelated.xml',content:xml}]){
    assert.ok(api.workspaceInput(p).error);
  }
});

test('new file names and sibling paths never accept separators or device aliases',()=>{
  assert.equal(api.newDiagramPath('/ws','new'),'\/ws/new.drawio');
  assert.equal(api.siblingPath('folder/a.drawio','copy.drawio.xml'),'folder/copy.drawio.xml');
  for(const x of ['../other','x/y','x\\y','NUL','a:stream','..',''])assert.throws(()=>api.newDiagramPath('/ws',x));
});
test('folder action only registers when supported and disposes with viewer',()=>{
  let action;const off=[];
  const dispose=api.registerWorkbench({registerTab(){return()=>off.push('tab');},registerFileViewer(){return()=>off.push('viewer');},registerFileAction(a){action=a;return()=>off.push('action');},openFile(){}});
  assert.equal(action.when({isDir:true,sessionId:'s'}),true);
  assert.equal(action.when({isDir:false,sessionId:'s'}),false);
  dispose();assert.deepEqual(off,['action','viewer','tab']);
});

test('draft cache is scoped, validates XML and supports explicit storage',()=>{
  const key=api.draftKey({sessionId:'s'},'a.drawio'),other=api.draftKey({sessionId:'t'},'a.drawio');
  const memory=new Map(),storage={getItem:k=>memory.get(k),setItem:(k,v)=>memory.set(k,v),removeItem:k=>memory.delete(k)};
  const item={xml:api.blank(),version:'v1'};
  assert.equal(api.setDraft(key,item,storage),true);assert.equal(api.getDraft(key,storage).version,'v1');
  assert.equal(api.getDraft(other,storage),null);assert.equal(memory.size,1);
  api.setDraft(key,null,storage);assert.equal(api.getDraft(key,storage),null);
});

test('raster PDF has valid header, page size, xref and bounded image dimensions',()=>{
  const jpeg=Uint8Array.from([255,216,0,255,217]);
  const pdf=Buffer.from(api.pdfFromJpeg(jpeg,640,480)).toString('latin1');
  assert.match(pdf,/^%PDF-1\.4/);
  assert.match(pdf,/\/MediaBox \[0 0 842 595\]/);
  const xref=Number(/startxref\n(\d+)/.exec(pdf)[1]);
  assert.equal(pdf.slice(xref,xref+4),'xref');
  const lines=pdf.slice(xref).split('\n');
  for(let i=1;i<=5;i++){const offset=Number(lines[i+2].slice(0,10));assert.equal(pdf.slice(offset,offset+7),i+' 0 obj');}
  assert.throws(()=>api.pdfFromJpeg(jpeg,10000,10000));
  assert.throws(()=>api.pdfFromJpeg(Uint8Array.from([1,2,3,4]),100,100));
});
test('PNG sibling filenames reject path separators and device names',()=>{
  assert.equal(api.pngSiblingPath('folder/a.drawio','preview'),'folder/preview.png');
  for(const name of ['../outside','CON','a/b','a\\b',''])assert.throws(()=>api.pngSiblingPath('a.drawio',name));
});

test('viewport capture only accepts finite scale and bounded zero-based page',()=>{
  const view=api.validView({scale:1.25,currentPage:2});
  assert.equal(view.scale,1.25);assert.equal(view.page,2);
  for(const data of [{scale:Infinity,currentPage:0},{scale:1,currentPage:-1},{scale:0,currentPage:0},{scale:1,currentPage:1.5}])assert.equal(api.validView(data),null);
});

test('multi-page raster PDF has ordered page objects and correct xref',()=>{
  const jpeg=Uint8Array.from([255,216,0,255,217]);
  const pdf=Buffer.from(api.pdfFromPages([{jpeg,width:640,height:480},{jpeg,width:480,height:640}])).toString('latin1');
  assert.match(pdf,/\/Kids \[3 0 R 6 0 R\] \/Count 2/);
  assert.match(pdf,/\/MediaBox \[0 0 595 842\]/);
  assert.match(pdf,/xref\n0 9/);
  assert.throws(()=>api.pdfFromPages([]));
  assert.equal(api.imageSiblingPath('folder/a.drawio','image','svg'),'folder/image.svg');
});

test('viewport metadata includes bounded finite scroll coordinates',()=>{
  const view=api.validView({scale:1,currentPage:2,scroll:{x:-50,y:125}});assert.equal(view.scroll.x,-50);assert.equal(view.scroll.y,125);
  assert.equal(api.validView({scale:1,currentPage:2,scroll:{x:Infinity,y:1}}).scroll,undefined);
});

test('browser and Host PDF generators produce identical bytes',async()=>{
  const {pdfFromPages}=await import('../lib/pdf.js');const pages=[{jpeg:Uint8Array.from([255,216,0,255,217]),width:100,height:200}];assert.deepEqual(Buffer.from(pdfFromPages(pages)),Buffer.from(api.pdfFromPages(pages)));
});

test('Draw.io embedded image lines are not a Drawio size violation',()=>{
  const xml='<mxfile><diagram><mxGraphModel><root><mxCell id="0" value="'+ 'a'.repeat(173581)+'"/></root></mxGraphModel></diagram></mxfile>';
  assert.ok(api.validXml(xml));assert.equal(api.workspaceInput({path:'a.drawio',size:xml.length,content:xml}).xml,xml);
  assert.match(api.workspaceInput({path:'a.drawio',largeFile:{size:xml.length,reason:'line'}}).error,/Better Sidebar/);
  assert.match(api.workspaceInput({path:'a.drawio',largeFile:{size:api.LIMIT+1,reason:'size'}}).error,/8 MiB/);
});

test('Style Studio exposes nine presets with Explainer default and preserves the legacy palette',()=>{assert.equal(api.STYLE_PRESETS.length,9);assert.equal(api.DEFAULT_STYLE_ID,'explainer');assert.equal(api.styleSettings('pastel',{width:.7}).width,.7);assert.equal(api.styleSettings('pastel').decision,'#FFF2CC');assert.equal(api.readStylePrefs().id,'explainer');assert.equal(api.styleSettings('explainer').fill,'#E5EFFB');assert.equal(api.styleSettings('explainer').decisionStroke,'#C5A46C');assert.equal(api.styleSettings('explainer').storageStroke,'#94B59B');assert.equal(api.styleSettings('explainer').violetStroke,'#B7A2CD');});

test('custom presets accept only bounded passive properties',()=>{const s=api.styleSettings('pastel');assert.equal(api.checkedStyle({...s,extra:'bad'}).extra,undefined);assert.throws(()=>api.checkedStyle({...s,fill:'url(test)'}));assert.throws(()=>api.checkedStyle({...s,width:99}));assert.equal(api.storedStyle('missing').fill,'#E5EFFB');});

test('new-document default is restricted to pristine generated blanks, not imports or populated files',()=>{const xml=api.blank();assert.equal(api.isNewBlank(xml),true);assert.match(xml,/grid="0"/);assert.match(xml,/page="0"/);assert.equal(api.isNewBlank(xml.replace('</root>','<mxCell id="2" vertex="1" parent="1"/></root>')),false);assert.equal(api.isNewBlank('<mxfile><diagram/></mxfile>'),false);assert.equal(api.storedStyle('dsh-drawio:new-style').fontSize,16);});
test('saved preference wins and Explainer guidance is creation-only',()=>{const stored={},out={};vm.runInNewContext(source,{console,require:()=>react,exports:out,localStorage:{getItem:k=>stored[k]??null}});stored['dsh-drawio:style']=JSON.stringify({id:'pastel',width:2});stored['dsh-drawio:new-style']=JSON.stringify(api.styleSettings('pastel'));assert.equal(out.__test.readStylePrefs().id,'pastel');assert.equal(out.__test.storedStyle('dsh-drawio:new-style').fill,'#DAE8FC');assert.match(api.aiStyleGuidance('generate',api.styleSettings('explainer')),/Soft Pastel Explainer/);assert.equal(api.aiStyleGuidance('edit',api.styleSettings('explainer')),'');assert.equal(api.aiStyleGuidance('generate',api.styleSettings('pastel')),'');});

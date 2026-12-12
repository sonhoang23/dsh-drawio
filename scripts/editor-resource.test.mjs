import test from 'node:test';
import assert from 'node:assert/strict';
import { createEditorResource, editorPrefix, publicAssetType } from '../lib/editor-resource.js';
const lock={version:'v32.8.3',sha256:'a'.repeat(64)};
const fixture=[
  {path:'js/main.js',data:'console.log(1)'},{path:'stencils/foo.xml',data:'<shapes/>'},
  {path:'WEB-INF/web.xml',data:'private'},{path:'META-INF/MANIFEST.MF',data:'private'},
  {path:'js/unsafe.html',data:'<script/>'},{path:'js/.env',data:'private'}
];
function setup(indexHtml=null) {
  const r=createEditorResource({lock,entries:fixture,extract:e=>Buffer.from(e.data),indexHtml});
  const req=(path,method='GET')=>r.resource(new Request('https://dsh.example'+r.prefix+'/'+path,{method}));
  return {...r,req};
}
test('serves only explicit static file types with pinned cache and isolated CORS',async()=>{
  const r=setup(),x=await r.req('js/main.js');
  assert.equal(r.assetCount,2);assert.equal(x.status,200);assert.equal(await x.text(),'console.log(1)');
  assert.equal(x.headers.get('access-control-allow-origin'),'null');
  assert.equal(x.headers.get('access-control-allow-credentials'),null);
  assert.match(x.headers.get('cache-control'),/immutable, no-transform/);
  assert.match(x.headers.get('content-type'),/javascript/);
  const h=await r.req('js/main.js','HEAD');assert.equal(h.status,200);assert.equal(await h.text(),'');
  assert.equal((await r.req('js/main.js','POST')).status,405);
});
test('does not expose server internals, arbitrary HTML, traversal or unlisted paths',async()=>{
  const r=setup();
  for(const path of ['WEB-INF/web.xml','META-INF/MANIFEST.MF','js/unsafe.html','js/.env','js/missing.js','js/%2fmain.js','js/%5cmain.js','js/%252e%252e/main.js','../js/main.js'])
    assert.equal((await r.req(path)).status,404,path);
  assert.equal(publicAssetType('../js/main.js'),null);
  assert.throws(()=>editorPrefix({version:'../x',sha256:lock.sha256}));
});
test('candidate entrypoint fails closed and uses an opaque sandbox when supplied',async()=>{
  assert.equal((await setup().req('index.html')).status,503);
  const x=await setup('<html>review fixture</html>').req('index.html');
  assert.equal(x.status,200);assert.equal(await x.text(),'<html>review fixture</html>');
  const csp=x.headers.get('content-security-policy');
  assert.match(csp,/sandbox allow-scripts/);assert.doesNotMatch(csp,/allow-same-origin/);
  assert.match(csp,/form-action 'none'/);assert.match(csp,/frame-ancestors 'self'/);
  assert.ok(csp.includes('https://dsh.example'+editorPrefix(lock)+'/'));
  assert.equal(x.headers.get('cache-control'),'no-store, no-transform');
});
test('extractor failure never leaks its error or local paths',async()=>{
  const r=createEditorResource({lock,entries:fixture,extract(){throw Error('/private/path')}});
  const x=await r.resource(new Request('https://dsh.example'+r.prefix+'/js/main.js'));
  assert.equal(x.status,500);assert.equal(await x.text(),'');
});

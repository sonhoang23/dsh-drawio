import test from 'node:test';
import assert from 'node:assert/strict';
import { acceptBridge,BRIDGE_KIND,localEditorUrl,injectLocalBridge } from '../lib/editor-bridge.js';
const nonce='x'.repeat(48),frame={},port={postMessage(){}},event={source:frame,origin:'null',data:{kind:BRIDGE_KIND,nonce},ports:[port]};
test('requires exact frame, opaque origin, nonce and one transferred port',()=>{
  assert.equal(acceptBridge(event,frame,nonce),port);
  for(const e of [{...event,source:{}},{...event,origin:'https://dsh.example'},{...event,data:{...event.data,nonce:'y'.repeat(48)}},{...event,ports:[]},{...event,ports:[port,port]}])
    assert.equal(acceptBridge(e,frame,nonce),null);
});
test('only pinned route and safe nonce can form a local editor URL',()=>{
  const url=localEditorUrl('/dsh-drawio/runtime/v32.8.3-'+'a'.repeat(64),nonce);
  assert.match(url,/embed=1&proto=json/);assert.match(url,/dshBridge=/);
  assert.throws(()=>localEditorUrl('https://evil.example',nonce));
  assert.throws(()=>localEditorUrl('/dsh-drawio/runtime/v32.8.3-'+'a'.repeat(64),'bad'));
});
test('injects before upstream bootstrap and rejects changed entrypoint',()=>{
  const marker='<script src="js/bootstrap.js"></script>',html=injectLocalBridge('<html>'+marker+'</html>');
  assert.ok(html.indexOf('local transport adapter')<html.indexOf('<script data-cfasync="false" src="js/bootstrap.js">'));
  assert.ok(html.includes('window.__dshDrawioInstallStartupRetry?.()'));
  assert.match(html,/<script data-cfasync="false" src="js\/bootstrap\.js">/);
  assert.throws(()=>injectLocalBridge('<html/>'));assert.throws(()=>injectLocalBridge(marker+marker));
  assert.doesNotMatch(html,/postMessage\([^;]*,\s*['"]\*['"]/);
});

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

test('native style preserves model structure, skips locked and special cells and rejects invalid input',async()=>{const {applyNativeStyle}=await import('../lib/editor-bridge.js');const node={vertex:true,style:'shape=rhombus;',geometry:{x:20},value:'label'},edge={edge:true,style:'edgeStyle=orthogonalEdgeStyle;',source:node},locked={vertex:true,locked:true,style:'x=1;'},image={vertex:true,style:'shape=image;'};let begins=0,ends=0;const model={cells:{node,edge,locked,image},isVertex:c=>!!c.vertex,isEdge:c=>!!c.edge,getParent:()=>null,getChildCount:()=>0,getStyle:c=>c.style,setStyle:(c,s)=>c.style=s,beginUpdate:()=>begins++,endUpdate:()=>ends++};const graph={isEnabled:()=>true,getModel:()=>model,getSelectionCells:()=>[node],isCellLocked:c=>!!c.locked,isCellVisible:()=>true,getCellStyle:c=>({shape:c===node?'rhombus':c===image?'image':'rectangle'})};const color='#DAE8FC',style={fill:color,decision:color,storage:color,start:color,stroke:color,decisionStroke:color,storageStroke:color,startStroke:color,font:'#333333',width:1.2,fontSize:12,rounded:1,curved:0,sketch:0,gradient:'none'};const set=(s,k,v)=>s+k+'='+v+';';assert.equal(applyNativeStyle(graph,style,'page',set),2);assert.equal(begins,1);assert.equal(ends,1);assert.match(node.style,/shape=rhombus;/);assert.equal(node.geometry.x,20);assert.equal(node.value,'label');assert.equal(edge.source,node);assert.equal(locked.style,'x=1;');assert.equal(image.style,'shape=image;');assert.throws(()=>applyNativeStyle(graph,{...style,stroke:'url(evil)'},'page',set));assert.equal(applyNativeStyle(graph,style,'selected',set),1);});

// Candidate for an opaque-origin frame. Parent commands travel via a transferred
// MessagePort, not Window.postMessage with a wildcard target.
export const BRIDGE_KIND='dsh-drawio:local-bridge-v1';
const NONCE=/^[A-Za-z0-9_-]{32,128}$/;
export function acceptBridge(event,frameWindow,nonce) {
  if (!NONCE.test(nonce) || !frameWindow || event.source!==frameWindow || event.origin!=='null' ||
      !event.data || event.data.kind!==BRIDGE_KIND || event.data.nonce!==nonce ||
      event.ports?.length!==1 || typeof event.ports[0].postMessage!=='function') return null;
  return event.ports[0];
}
export function localEditorUrl(prefix,nonce) {
  if (!/^\/dsh-drawio\/runtime\/v\d+\.\d+\.\d+-[a-f0-9]{64}(?:\/[a-f0-9]{48})?$/.test(prefix) || !NONCE.test(nonce)) throw Error('Invalid local editor session');
  return prefix+'/index.html?embed=1&proto=json&spin=1&libraries=1&saveAndExit=0&noExitBtn=1&suppressNewWindows=1&local=1&offline=1&stealth=1&pwa=0&dshBridge='+nonce;
}
// Style-only native transaction. No document replacement or geometry mutation.
export function applyNativeStyle(graph,style,scope,setStyle){
 const colors=['fill','decision','storage','start','stroke','decisionStroke','storageStroke','startStroke','font'];
 if(!style||!['page','selected'].includes(scope)||!colors.every(k=>typeof style[k]==='string'&&/^#[0-9A-Fa-f]{6}$/.test(style[k]))||
 !Number.isFinite(style.width)||style.width<.5||style.width>4||!Number.isInteger(style.fontSize)||style.fontSize<9||style.fontSize>24||
 !['rounded','curved','sketch'].every(k=>[0,1].includes(style[k]))||!(style.gradient==='none'||typeof style.gradient==='string'&&/^#[0-9A-Fa-f]{6}$/.test(style.gradient)))throw Error('Invalid style');
 if(!graph?.isEnabled()||graph.isEditing?.())throw Error('Editor not editable');
 const model=graph.getModel(),cells=scope==='selected'?graph.getSelectionCells():Object.values(model.cells||{});
 if(cells.length>20000)throw Error('Too many cells');
 const changes=[];
 for(const cell of cells){
  if(!cell||!(model.isVertex(cell)||model.isEdge(cell))||graph.isCellLocked(cell)||!graph.isCellVisible(cell))continue;
  let ancestor=model.getParent(cell),skip=false;
  while(ancestor){if(!graph.isCellVisible(ancestor)||graph.isCellLocked(ancestor)){skip=true;break;}ancestor=model.getParent(ancestor);}
  if(skip)continue;
  const effective=graph.getCellStyle(cell)||{},original=model.getStyle(cell)||'',edge=model.isEdge(cell),shape=effective.shape||'rectangle';
  if(!edge&&(!['rectangle','rhombus','ellipse','cylinder','cylinder3'].includes(shape)||effective.image||effective.container==='1'||effective.container===1||model.getChildCount(cell)>0||effective.fillColor==='none'))continue;
  const role=shape==='rhombus'?'decision':shape==='cylinder'||shape==='cylinder3'?'storage':shape==='ellipse'?'start':'fill';
  const props=edge?{strokeColor:style.stroke,strokeWidth:style.width,curved:style.curved,sketch:style.sketch}:
   {fillColor:style[role],strokeColor:role==='fill'?style.stroke:style[role+'Stroke'],fontColor:style.font,strokeWidth:style.width,fontSize:style.fontSize,rounded:style.rounded,sketch:style.sketch,gradientColor:style.gradient,shadow:0};
  let next=original;
  for(const [key,value] of Object.entries(props))next=setStyle(next,key,String(value));
  if(next!==original)changes.push([cell,next]);
 }
 if(!changes.length)return 0;
 model.beginUpdate();try{for(const [cell,next] of changes)model.setStyle(cell,next);}finally{model.endUpdate();}
 return changes.length;
}

function bootstrap(applyNativeStyle) {
  const u=new URL(location.href),nonce=u.searchParams.get('dshBridge');
  if (!/^[A-Za-z0-9_-]{32,128}$/.test(nonce||'') || window.parent===window) return;
  const channel=new MessageChannel(),parentOrigin=u.origin,limit=8*1024*1024;
  // Report startup failures without sending raw stack traces, URLs (tickets),
  // document contents or arbitrary exception messages across the boundary.
  const critical=new Set(['shapes-14-6-5.min.js','stencils.min.js','extensions.min.js','bootstrap.js','main.js','app.min.js','PreConfig.js','PostConfig.js']);
  let started=false,reported=false;
  function report(code,asset=''){
    if(started||reported)return;
    reported=true;
    window.parent.postMessage({kind:'dsh-drawio:startup-error',nonce,code,asset},parentOrigin);
  }
  window.addEventListener('error',e=>{
    const target=e.target;
    if(target?.tagName==='SCRIPT'){
      try{
        const url=new URL(target.src,location.href),asset=url.pathname.split('/').pop();
        // The three deferred upstream scripts are retried by the loader below.
        if(url.origin===parentOrigin&&critical.has(asset)&&!['shapes-14-6-5.min.js','stencils.min.js','extensions.min.js'].includes(asset))report('script',asset);
      }catch{}
    }
  },true);
  const observer=new MutationObserver(()=>{
    const body=document.body;
    if(body?.children.length===1&&body.firstElementChild?.tagName==='PRE'){
      report('bootstrap');
      observer.disconnect();
    }
  });
  observer.observe(document.documentElement,{childList:true,subtree:true});
  // The pinned upstream bootstrap defines mxscript before main.js runs.
  // Retry only its three known local startup scripts, once, with a fresh URL.
  // Never retry a workspace mutation or fetch a different origin.
  window.__dshDrawioInstallStartupRetry=()=>{
    const original=window.mxscript;
    if(typeof original!=='function')return;
    window.mxscript=function(src,onLoad,id,key,noWrite,onError){
      const known=/^js\/(shapes-14-6-5\.min\.js|stencils\.min\.js|extensions\.min\.js)$/.exec(src);
      if(!known||typeof onError!=='function')return original.apply(this,arguments);
      const self=this;
      return original.call(self,src,onLoad,id,key,noWrite,()=>{
        original.call(self,src+'?dshRetry=1',onLoad,id,key,noWrite,(message,e)=>{
          report('script',known[1]);onError(message,e);
        });
      });
    };
    delete window.__dshDrawioInstallStartupRetry;
  };
  // Pinned v32.8.3 extension: createLoadMessage exposes the live UI, scale,
  // currentPage, translate and graph container. Observe only view metadata.
  let viewUi=null,viewTimer=null,lastView='',detach=null,styleReadOnly=true;
  function attachView(ui){
    if(viewUi===ui)return;
    detach?.();viewUi=ui;
    const graph=ui.editor.graph,container=graph.container;
    const emit=()=>{
      clearTimeout(viewTimer);viewTimer=setTimeout(()=>{
        try{
          const scale=graph.view.scale,t=graph.view.translate;
          const state={event:'dsh-view',nonce,scale,currentPage:ui.getSelectedPageIndex(),scroll:{x:container.scrollLeft/scale-t.x,y:container.scrollTop/scale-t.y}};
          if(!Number.isFinite(scale)||scale<=0||!Number.isFinite(state.scroll.x)||!Number.isFinite(state.scroll.y))return;
          const json=JSON.stringify(state);
          if(json!==lastView){lastView=json;window.parent.postMessage(json,parentOrigin);}
        }catch{}
      },100);
    };
    container.addEventListener('scroll',emit,{passive:true});
    ui.editor.addListener('pageSelected',emit);
    graph.view.addListener(mxEvent.SCALE,emit);
    graph.view.addListener(mxEvent.TRANSLATE,emit);
    graph.view.addListener(mxEvent.SCALE_AND_TRANSLATE,emit);
    detach=()=>{clearTimeout(viewTimer);container.removeEventListener('scroll',emit);ui.editor.removeListener(emit);graph.view.removeListener(emit);};
    emit();
  }
  let patched=false;
  function installViewObserver(){
    if(patched||typeof EditorUi==='undefined'||typeof EditorUi.prototype.createLoadMessage!=='function')return;
    const original=EditorUi.prototype.createLoadMessage;
    EditorUi.prototype.createLoadMessage=function(){
      const result=original.apply(this,arguments);
      try{attachView(this);}catch{}
      return result;
    };
    patched=true;
  }
  channel.port1.onmessage=e=>{
    if(typeof e.data!=='string'||e.data.length>limit+8192)return;
    let action;
    try{action=JSON.parse(e.data);}catch{return;}
    if(!action||typeof action!=='object'||!['load','export','status','fit','template','invokeAction','dshApplyStyle'].includes(action.action))return;
    if(action.action==='load'&&(typeof action.xml!=='string'||action.xml.length>limit||/<\s*!\s*(?:DOCTYPE|ENTITY)\b/i.test(action.xml)))return;
    if(action.action==='export'&&!['xml','png','svg'].includes(action.format))return;
    if(action.action==='fit'&&(!Number.isFinite(action.border)||action.border<0||action.border>64))return;
    if(action.action==='template'&&(action.templatesOnly!==true||action.noExitOnCancel!==true||action.callback!==true||action.enableRecent||action.enableSearchDocs||action.enableCustomTemp||typeof action.dshRequestId!=='string'||!/^[a-f0-9]{32}$/.test(action.dshRequestId)))return;
    if(action.action==='invokeAction'&&!['showShapePicker','toggleShapes','createShape','editShape','zoomIn','zoomOut','undo','redo','insertPage','duplicatePage','delete'].includes(action.actionName))return;
    if(action.action==='dshApplyStyle'){
      if(typeof action.dshRequestId!=='string'||!/^[a-f0-9]{32}$/.test(action.dshRequestId))return;
      const reply={event:'dsh-style',nonce,id:action.dshRequestId,count:0};
      try{
        if(styleReadOnly||!viewUi||typeof mxUtils==='undefined'||typeof mxUtils.setStyle!=='function')throw Error('Not editable');
        reply.count=applyNativeStyle(viewUi.editor.graph,action.style,action.scope,mxUtils.setStyle);
      }catch{reply.error=true;}
      window.parent.postMessage(JSON.stringify(reply),parentOrigin);return;
    }
    if(action.action==='load'){styleReadOnly=action.readOnly===true;started=true;observer.disconnect();installViewObserver();}
    // Feed only the documented upstream embed handler. The source/origin values
    // refer to the real embedding parent; the isolated frame cannot access its DOM.
    window.dispatchEvent(new MessageEvent('message',{data:e.data,origin:parentOrigin,source:window.parent}));
  };
  window.addEventListener('pagehide',()=>{observer.disconnect();detach?.();channel.port1.close();},{once:true});
  window.addEventListener('load',()=>setTimeout(()=>{
    window.parent.postMessage({kind:'dsh-drawio:local-bridge-v1',nonce},parentOrigin,[channel.port2]);
  },0),{once:true});
}
export function injectLocalBridge(indexHtml) {
  const marker='<script src="js/bootstrap.js"></script>';
  if(typeof indexHtml!=='string'||indexHtml.split(marker).length!==2)throw Error('Pinned index bootstrap marker changed');
  return indexHtml.replace(marker,'<!-- DSH Drawio: local transport adapter -->\n<script>('+bootstrap.toString()+')('+applyNativeStyle.toString()+');</script>\n'+marker+'\n<script>window.__dshDrawioInstallStartupRetry?.();</script>').replace(/<script(?=[\s>])/g,'<script data-cfasync="false"');
}

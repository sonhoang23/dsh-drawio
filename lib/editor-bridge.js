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
export function applyNativeStyle(graph,style,scope,setStyle,stats={nodes:0,edges:0,skipped:0,unchanged:0}){
 const colors=['fill','decision','storage','start','stroke','decisionStroke','storageStroke','startStroke','font'];
 const mode=style?.mode||'semantic';if(!['semantic','uniform','keep','colors'].includes(mode)||['violet','violetStroke'].some(k=>style?.[k]!=null&&(typeof style[k]!=='string'||!/^#[0-9a-f]{6}$/i.test(style[k]))))throw Error('Invalid mode or color');
 if(!style||!['page','selected'].includes(scope)||!colors.every(k=>typeof style[k]==='string'&&/^#[0-9A-Fa-f]{6}$/.test(style[k]))||
 !Number.isFinite(style.width)||style.width<.5||style.width>4||!Number.isInteger(style.fontSize)||style.fontSize<9||style.fontSize>24||
 !['rounded','curved','sketch'].every(k=>[0,1].includes(style[k]))||!(style.gradient==='none'||typeof style.gradient==='string'&&/^#[0-9A-Fa-f]{6}$/.test(style.gradient)))throw Error('Invalid style');
 if(!graph?.isEnabled()||graph.isEditing?.())throw Error('Editor not editable');
 const model=graph.getModel(),cells=scope==='selected'?graph.getSelectionCells():Object.values(model.cells||{});
 if(cells.length>20000)throw Error('Too many cells');
 const changes=[],eligible=[];
 for(const cell of cells){
  if(!cell||!(model.isVertex(cell)||model.isEdge(cell)))continue;
  if(graph.isCellLocked(cell)||!graph.isCellVisible(cell)){stats.skipped++;continue;}
  let ancestor=model.getParent(cell),skip=false;
  while(ancestor){if(!graph.isCellVisible(ancestor)||graph.isCellLocked(ancestor)){skip=true;break;}ancestor=model.getParent(ancestor);}
  if(skip){stats.skipped++;continue;}
  const effective=graph.getCellStyle(cell)||{},original=model.getStyle(cell)||'',edge=model.isEdge(cell),shape=effective.shape||'rectangle';
  if(!edge&&(!['rectangle','label','rhombus','ellipse','cylinder','cylinder3'].includes(shape)||effective.image||effective.indicatorShape||effective.container==='1'||effective.container===1||model.getChildCount(cell)>0||effective.fillColor==='none')){stats.skipped++;continue;}
  eligible.push({cell,edge,shape,effective,original});
 }
 // A non-default base font is normalized against the most common eligible node size.
 // Default 12 preserves existing sizes. Re-applying a target size is idempotent.
 const fontCounts=new Map();for(const item of eligible){if(item.edge)continue;const n=Number(item.effective.fontSize);if(Number.isFinite(n)&&n>0)fontCounts.set(n,(fontCounts.get(n)||0)+1);}
 const fontBase=[...fontCounts].sort((a,b)=>b[1]-a[1]||a[0]-b[0])[0]?.[0]||12;
 const factor=style.fontSize===12?1:style.fontSize/fontBase;
 for(const {cell,edge,shape,effective,original} of eligible){
  // Classify existing palette by hue for semantic group preservation. Neutral colors
  // remain in the base role; violet has its own derived color rather than flattening.
  function colorRole(hex,fallback){
   if(typeof hex!=='string'||!/^#[0-9a-f]{6}$/i.test(hex))return fallback;
   const [r,g,b]=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255),max=Math.max(r,g,b),min=Math.min(r,g,b),d=max-min;
   if(d<.035)return fallback;
   let h=(max===r?(g-b)/d:max===g?(b-r)/d+2:(r-g)/d+4)*60;if(h<0)h+=360;
   return h<22||h>=330?'start':h<75?'decision':h<165?'storage':h<255?'fill':'violet';
  }
  function mix(a,b,t){return '#'+[1,3,5].map(i=>Math.round(parseInt(a.slice(i,i+2),16)*(1-t)+parseInt(b.slice(i,i+2),16)*t).toString(16).padStart(2,'0')).join('').toUpperCase();}
  const fallback=shape==='rhombus'?'decision':shape==='cylinder'||shape==='cylinder3'?'storage':shape==='ellipse'?'start':'fill';
  const role=mode==='uniform'?'fill':colorRole(edge?effective.strokeColor:effective.fillColor,fallback);
  const palette={fill:style.fill,decision:style.decision,storage:style.storage,start:style.start,violet:style.violet||mix(style.fill,style.start,.5)};
  const strokes={fill:style.stroke,decision:style.decisionStroke,storage:style.storageStroke,start:style.startStroke,violet:style.violetStroke||mix(style.stroke,style.startStroke,.5)};
  const oldFont=Number(effective.fontSize),fontSize=Math.max(6,Math.min(96,Math.round((Number.isFinite(oldFont)&&oldFont>0?oldFont:12)*factor)));
  const props={};
  if(mode!=='keep'){
   if(edge){if(effective.strokeColor!=='none')props.strokeColor=strokes[role];}
   else {props.fillColor=palette[role];if(effective.strokeColor!=='none')props.strokeColor=strokes[role];props.fontColor=style.font;props.gradientColor=style.gradient;}
  }
  if(mode!=='colors'){
   Object.assign(props,{strokeWidth:style.width,sketch:style.sketch});
   if(edge){props.curved=style.curved;}
   else Object.assign(props,{fontSize,rounded:style.rounded,shadow:0});
  }
  let next=original;
  for(const [key,value] of Object.entries(props))next=setStyle(next,key,String(value));
  if(next!==original){changes.push([cell,next]);stats[edge?'edges':'nodes']++;}else stats.unchanged++;
 }
 if(!changes.length)return 0;
 model.beginUpdate();try{for(const [cell,next] of changes)model.setStyle(cell,next);}finally{model.endUpdate();}
 return changes.length;
}


// Detached page snapshots use the pinned upstream uncompressed XML API.
export function styleSnapshot(ui,style,scope,apply,setStyle,previewOnly=false){
 if(!['page','selected','document'].includes(scope))throw Error('Invalid scope');
 const original=ui.getXmlFileData(true,false,true),clone=original.cloneNode(true),live=ui.editor.graph;
 const models=clone.nodeName==='mxGraphModel'?[clone]:Array.from(clone.getElementsByTagName('diagram')).map(d=>Array.from(d.children).find(c=>c.nodeName==='mxGraphModel'));
 if(!models.length||models.some(x=>!x)||models.length>50)throw Error('Unsupported pages');
 const index=ui.getSelectedPageIndex(),selected=new Set(live.getSelectionCells().map(c=>String(c.id)));let count=0,total=0;const stats={nodes:0,edges:0,skipped:0,unchanged:0};
 for(let i=0;i<models.length;i++){
  if(scope!=='document'&&i!==Math.max(0,index))continue;
  const cells=Array.from(models[i].getElementsByTagName('mxCell')),map=new Map();
  total+=cells.length;if(total>20000)throw Error('Too many cells');
  for(const c of cells){const id=c.getAttribute('id')||c.parentNode?.getAttribute?.('id');if(id)map.set(id,c);}
  const isEdge=c=>c.getAttribute('edge')==='1',isVertex=c=>c.getAttribute('vertex')==='1',parent=c=>map.get(c.getAttribute('parent'))||null;
  const sheet=live.getStylesheet(),effective=c=>sheet.getCellStyle(c.getAttribute('style')||'',isEdge(c)?sheet.getDefaultEdgeStyle():sheet.getDefaultVertexStyle());
  const children=new Map();for(const c of cells){const p=parent(c);if(p)children.set(p,(children.get(p)||0)+1);}
  const model={cells:Object.fromEntries(map),isVertex,isEdge,getParent:parent,getChildCount:c=>children.get(c)||0,getStyle:c=>c.getAttribute('style')||'',setStyle:(c,s)=>c.setAttribute('style',s),beginUpdate(){},endUpdate(){}};
  const graph={isEnabled:()=>true,getModel:()=>model,getSelectionCells:()=>[...map].filter(([id])=>selected.has(id)).map(([,c])=>c),isCellLocked:c=>String(effective(c)?.locked)==='1'||c.getAttribute('locked')==='1',isCellVisible:c=>c.getAttribute('visible')!=='0',getCellStyle:effective};
  count+=apply(graph,style,scope==='selected'?'selected':'page',setStyle,stats);
 }
 const serializer=new XMLSerializer(),page=Math.max(0,index);let beforeNode=original,afterNode=clone;
 if(previewOnly&&original.nodeName!=='mxGraphModel'){const originalModels=Array.from(original.getElementsByTagName('diagram')).map(d=>Array.from(d.children).find(c=>c.nodeName==='mxGraphModel'));beforeNode=originalModels[page];afterNode=models[page];if(!beforeNode||!afterNode)throw Error('Missing preview page');}
 const before=serializer.serializeToString(beforeNode),after=serializer.serializeToString(afterNode);
 if(new TextEncoder().encode(before).length>8*1024*1024||new TextEncoder().encode(after).length>8*1024*1024)throw Error('Snapshot too large');
 return {before,after,count,stats,page:previewOnly?0:Math.max(0,index)};
}
export function extractStyle(graph,fallback){
 const cells=graph.getSelectionCells().filter(c=>graph.getModel().isVertex(c)||graph.getModel().isEdge(c));if(!cells.length)throw Error('Select cells');
 const s={...fallback},hex=v=>typeof v==='string'&&/^#[0-9a-f]{6}$/i.test(v);
 for(const cell of cells){const v=graph.getCellStyle(cell)||{},shape=v.shape||'rectangle',role=shape==='rhombus'?'decision':/^cylinder/.test(shape)?'storage':shape==='ellipse'?'start':'fill';
 if(graph.getModel().isVertex(cell)&&hex(v.fillColor))s[role]=v.fillColor;
 if(hex(v.strokeColor))s[role==='fill'?'stroke':role+'Stroke']=v.strokeColor;
 if(hex(v.fontColor))s.font=v.fontColor;
 if(Number(v.strokeWidth)>=.5&&Number(v.strokeWidth)<=4)s.width=Number(v.strokeWidth);
 if(Number.isInteger(Number(v.fontSize))&&Number(v.fontSize)>=9&&Number(v.fontSize)<=24)s.fontSize=Number(v.fontSize);
 for(const k of ['rounded','curved','sketch'])if(['0','1'].includes(String(v[k])))s[k]=Number(v[k]);
 if(hex(v.gradientColor)||v.gradientColor==='none')s.gradient=v.gradientColor;
 }return s;
}
export function gridLayout(graph){
 const m=graph.getModel(),eligible=c=>{if(!m.isVertex(c)||m.getChildCount(c)!==0)return false;for(let p=c;p;p=m.getParent(p))if(graph.isCellLocked(p)||!graph.isCellVisible(p))return false;return true;},cells=graph.getSelectionCells().filter(eligible);
 if(cells.length<2||cells.length>500||!cells.every(c=>m.getParent(c)===m.getParent(cells[0])))throw Error('Select sibling vertices');
 const boxes=cells.map(c=>m.getGeometry(c));if(boxes.some(g=>!g||g.relative||![g.x,g.y,g.width,g.height].every(Number.isFinite)))throw Error('Unsupported geometry');
 const x=Math.min(...boxes.map(g=>g.x)),y=Math.min(...boxes.map(g=>g.y)),w=Math.max(...boxes.map(g=>g.width))+32,h=Math.max(...boxes.map(g=>g.height))+32,cols=Math.ceil(Math.sqrt(cells.length));
 m.beginUpdate();try{cells.forEach((c,i)=>{const g=boxes[i].clone();g.x=x+(i%cols)*w;g.y=y+Math.floor(i/cols)*h;m.setGeometry(c,g);});}finally{m.endUpdate();}return cells.length;
}

function bootstrap(applyNativeStyle,styleSnapshot,extractStyle,gridLayout) {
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
    const selection=()=>window.parent.postMessage(JSON.stringify({event:'dsh-selection',nonce}),parentOrigin);graph.getSelectionModel().addListener(mxEvent.CHANGE,selection);
    detach=()=>{clearTimeout(viewTimer);container.removeEventListener('scroll',emit);ui.editor.removeListener(emit);graph.view.removeListener(emit);graph.getSelectionModel().removeListener(selection);};
    emit();
  }
  let patched=false,defaultListener=null;
  function setDefault(graph,value){
    if(defaultListener){viewUi.removeListener(defaultListener);defaultListener=null;}
    if(!value){viewUi.clearDefaultStyle?.();return;}
    applyNativeStyle({isEnabled:()=>true,getModel:()=>({}),getSelectionCells:()=>[]},value,'selected',mxUtils.setStyle);
    const update=()=>{Object.assign(graph.currentVertexStyle||={}, {fillColor:value.fill,strokeColor:value.stroke,fontColor:value.font,strokeWidth:String(value.width),fontSize:String(value.fontSize),rounded:String(value.rounded),sketch:String(value.sketch),gradientColor:value.gradient,shadow:'0'});Object.assign(graph.currentEdgeStyle||={}, {strokeColor:value.stroke,strokeWidth:String(value.width),curved:String(value.curved),sketch:String(value.sketch)});};
    update();defaultListener=update;viewUi.addListener('styleChanged',update);
  }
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
      const reply={event:'dsh-style',nonce,id:action.dshRequestId,count:0,styleProtocol:2};
      try{
        if(action.styleProtocol!==2){reply.versionMismatch=true;throw Error('Style protocol mismatch');}
        if(styleReadOnly||!viewUi||typeof mxUtils==='undefined'||typeof mxUtils.setStyle!=='function')throw Error('Not editable');
        const graph=viewUi.editor.graph,kind=action.kind||'apply';
        if(kind==='preview'||kind==='document')Object.assign(reply,styleSnapshot(viewUi,action.style,kind==='document'?'document':action.scope,applyNativeStyle,mxUtils.setStyle,kind==='preview'));
        else if(kind==='extract')reply.style=extractStyle(graph,action.style);
        else if(kind==='layout')reply.count=gridLayout(graph);
        else if(kind==='default')setDefault(graph,action.style);
        else if(kind==='apply'){reply.stats={nodes:0,edges:0,skipped:0,unchanged:0};reply.count=applyNativeStyle(graph,action.style,action.scope,mxUtils.setStyle,reply.stats);}
        else throw Error('Unknown style command');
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
    window.parent.postMessage({kind:'dsh-drawio:local-bridge-v1',nonce,styleProtocol:2},parentOrigin,[channel.port2]);
  },0),{once:true});
}
export function injectLocalBridge(indexHtml) {
  const marker='<script src="js/bootstrap.js"></script>';
  if(typeof indexHtml!=='string'||indexHtml.split(marker).length!==2)throw Error('Pinned index bootstrap marker changed');
  return indexHtml.replace(marker,'<!-- DSH Drawio: local transport adapter -->\n<script>('+bootstrap.toString()+')('+[applyNativeStyle,styleSnapshot,extractStyle,gridLayout].map(f=>f.toString()).join(',')+');</script>\n'+marker+'\n<script>window.__dshDrawioInstallStartupRetry?.();</script>').replace(/<script(?=[\s>])/g,'<script data-cfasync="false"');
}

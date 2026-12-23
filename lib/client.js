console.info('[dsh-drawio] client bundle arrived');
window.__ModuleLoader__.load({
  id: 'dsh-drawio',
  factory: (require) => {
    const module = { exports: {} };
    const exports = module.exports;
/* Independent DSH Drawio local editor integration. */
console.info('[dsh-drawio] client factory materializing');
const React = require('react');
const h = React.createElement;
const PANEL_ID = 'drawio';
const ORIGIN = 'null';
const URL_EDITOR = '/dsh-drawio/runtime-session';
const LIMIT = 8 * 1024 * 1024;
const PNG_EXPORT_MARGIN = 48;
function blank() {
  const id = 'p-' + (typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36));
  return '<mxfile><diagram id="' + id + '" name="Page-1"><mxGraphModel dx="900" dy="650" grid="0" gridSize="10" page="0" pageWidth="827" pageHeight="1169" background="#FFFFFF"><root><mxCell id="0"/><mxCell id="1" parent="0"/></root></mxGraphModel></diagram></mxfile>';
}
// Only the exact empty document emitted by blank() is treated as a fresh workspace file.
function isNewBlank(xml){return typeof xml==='string'&&/^<mxfile><diagram id="p-[a-z0-9-]+" name="Page-1"><mxGraphModel dx="900" dy="650" grid="0" gridSize="10" page="0" pageWidth="827" pageHeight="1169" background="#FFFFFF"><root><mxCell id="0"\/><mxCell id="1" parent="0"\/><\/root><\/mxGraphModel><\/diagram><\/mxfile>$/.test(xml);}
function validXml(xml) {
  if (typeof xml !== 'string' || !xml.length || xml.length > LIMIT || /<\s*!\s*(?:DOCTYPE|ENTITY)\b/i.test(xml)) return false;
  if (!/^<(mxfile|mxGraphModel)(?:\s|\/?>)/.test(xml.replace(/^\uFEFF/, '').trimStart().replace(/^<\?xml\s[^?]*\?>\s*/i, ''))) return false;
  let size=0;
  for(const ch of xml){const cp=ch.codePointAt(0);size+=cp<=0x7f?1:cp<=0x7ff?2:cp<=0xffff?3:4;if(size>LIMIT)return false;}
  if(typeof DOMParser!=='undefined'){
    try{const parsed=new DOMParser().parseFromString(xml,'application/xml');return !parsed.doctype&&!parsed.getElementsByTagName('parsererror').length&&['mxfile','mxGraphModel'].includes(parsed.documentElement?.localName);}
    catch{return false;}
  }
  return true;
}
function safeName(name) {
  const base = String(name || '').split(/[\\/]/).pop().replace(/[\u0000-\u001f\u007f<>:"|?*]/g, '_').trim().slice(0, 120).replace(/\.(?:drawio\.xml|drawio|xml)$/i, '');
  return (base || 'diagram') + '.drawio';
}
function parseEvent(event, win) {
  if (!win || !event || event.source !== win || event.origin !== ORIGIN) return null;
  let data = event.data;
  if (typeof data === 'string') {
    if (data.length > LIMIT * 4 + 8192) return null;
    try { data = JSON.parse(data); } catch { return null; }
  }
  if (!data || typeof data !== 'object' || Array.isArray(data) || !['init', 'load', 'autosave', 'save', 'export', 'exit','zoom','template','fit','dsh-view','dsh-style','dsh-selection'].includes(data.event)) return null;
  if (data.xml != null && (typeof data.xml !== 'string' || data.xml.length > LIMIT)) return null;
  if(data.data!=null&&(typeof data.data!=='string'||data.data.length>LIMIT*2))return null;
  return data;
}
function imageBlob(format,data){
  if(typeof data!=='string'||data.length>LIMIT*2)throw Error('Ảnh xuất quá lớn hoặc không hợp lệ');
  if(format==='png'){
    const prefix='data:image/png;base64,';
    if(!data.startsWith(prefix)||!/^[A-Za-z0-9+/]+={0,2}$/.test(data.slice(prefix.length)))throw Error('PNG không hợp lệ');
    const binary=atob(data.slice(prefix.length));
    if(binary.length<8||binary.slice(0,8)!=='\x89PNG\r\n\x1a\n')throw Error('PNG không hợp lệ');
    return new Blob([Uint8Array.from(binary,c=>c.charCodeAt(0))],{type:'image/png'});
  }
  if(format==='svg'){
    const parsed=new DOMParser().parseFromString(data,'image/svg+xml');
    if(parsed.doctype||parsed.getElementsByTagName('parsererror').length||parsed.documentElement?.localName!=='svg')throw Error('SVG không hợp lệ');
    // Export a passive SVG. Refuse active constructs rather than inject them
    // into the parent page or create a potentially executable saved document.
    for(const el of parsed.querySelectorAll('*')){
      if(['script','iframe','object','embed','foreignobject','a','animate','set','animatetransform','animatemotion','style'].includes(el.localName.toLowerCase()))throw Error('SVG có nội dung động; hãy dùng PNG');
      for(const a of el.attributes){
        if(/^on/i.test(a.localName)||/^(href|src)$/i.test(a.localName)&&!a.value.startsWith('#')||/url\s*\(\s*['"]?(?!#)/i.test(a.value)||/@import|javascript:|data:text\/html/i.test(a.value))throw Error('SVG có liên kết ngoài hoặc nội dung động; hãy dùng PNG');
      }
    }
    return new Blob([new XMLSerializer().serializeToString(parsed)],{type:'image/svg+xml'});
  }
  throw Error('Định dạng xuất không hỗ trợ');
}
async function pngWithMargin(blob,margin=PNG_EXPORT_MARGIN){
  const url=URL.createObjectURL(blob);
  try{
    const image=await new Promise((resolve,reject)=>{const img=new Image();img.onload=()=>resolve(img);img.onerror=()=>reject(Error('Không đọc được PNG để thêm lề'));img.src=url;});
    const width=image.naturalWidth,height=image.naturalHeight,outWidth=width+margin*2,outHeight=height+margin*2;
    if(!width||!height||outWidth>8192||outHeight>8192||outWidth*outHeight>16000000)throw Error('Ảnh PNG quá lớn để thêm lề an toàn');
    const canvas=document.createElement('canvas');canvas.width=outWidth;canvas.height=outHeight;
    const ctx=canvas.getContext('2d');if(!ctx)throw Error('Không tạo được canvas để thêm lề PNG');
    ctx.fillStyle='#fff';ctx.fillRect(0,0,outWidth,outHeight);ctx.drawImage(image,margin,margin);
    const result=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
    canvas.width=0;canvas.height=0;
    if(!result||result.size>LIMIT)throw Error('PNG sau khi thêm lề vượt giới hạn 8 MiB');
    return result;
  }finally{URL.revokeObjectURL(url);}
}
async function pngDataUrl(blob){
  return await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>typeof reader.result==='string'?resolve(reader.result):reject(Error('Không mã hóa được PNG'));reader.onerror=()=>reject(Error('Không mã hóa được PNG'));reader.readAsDataURL(blob);});
}
// A self-contained raster PDF, one A4 page, no server or remote conversion.
// The JPEG is produced locally from the editor's bounded PNG export.
function pdfFromPages(pages){
  if(!Array.isArray(pages)||!pages.length||pages.length>30)throw Error('PDF hỗ trợ tối đa 30 trang mỗi lần');
  let total=0;
  for(const {jpeg,width,height} of pages){
    if(!Number.isInteger(width)||!Number.isInteger(height)||width<1||height<1||width*height>16000000||jpeg.length<4||jpeg.length>LIMIT||jpeg[0]!==255||jpeg[1]!==216||jpeg[jpeg.length-2]!==255||jpeg[jpeg.length-1]!==217)throw Error('Ảnh PDF không hợp lệ');
    total+=jpeg.length;if(total>32*1024*1024)throw Error('PDF vượt giới hạn 32 MiB ảnh');
  }
  const chunks=[],offsets=[0];let length=0;
  function add(v){const bytes=typeof v==='string'?Uint8Array.from(v,ch=>ch.charCodeAt(0)):v;chunks.push(bytes);length+=bytes.length;}
  function object(id,...data){offsets[id]=length;add(id+' 0 obj\n');for(const part of data)add(part);add('\nendobj\n');}
  add('%PDF-1.4\n');
  object(1,'<< /Type /Catalog /Pages 2 0 R >>');
  object(2,'<< /Type /Pages /Kids ['+pages.map((_,i)=>(3+i*3)+' 0 R').join(' ')+'] /Count '+pages.length+' >>');
  pages.forEach(({jpeg,width,height},i)=>{
    const id=3+i*3,pageWidth=width>height?842:595,pageHeight=width>height?595:842;
    const scale=Math.min((pageWidth-48)/width,(pageHeight-48)/height),w=width*scale,h=height*scale;
    const commands='q\n'+w.toFixed(3)+' 0 0 '+h.toFixed(3)+' '+((pageWidth-w)/2).toFixed(3)+' '+((pageHeight-h)/2).toFixed(3)+' cm\n/Im0 Do\nQ\n';
    object(id,'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 '+pageWidth+' '+pageHeight+'] /Resources << /XObject << /Im0 '+(id+1)+' 0 R >> >> /Contents '+(id+2)+' 0 R >>');
    object(id+1,'<< /Type /XObject /Subtype /Image /Width '+width+' /Height '+height+' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length '+jpeg.length+' >>\nstream\n',jpeg,'\nendstream');
    object(id+2,'<< /Length '+commands.length+' >>\nstream\n',commands,'endstream');
  });
  const xref=length,size=offsets.length;
  add('xref\n0 '+size+'\n0000000000 65535 f \n'+offsets.slice(1).map(v=>String(v).padStart(10,'0')+' 00000 n \n').join('')+'trailer\n<< /Size '+size+' /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF\n');
  const result=new Uint8Array(length);let cursor=0;for(const chunk of chunks){result.set(chunk,cursor);cursor+=chunk.length;}return result;
}
function pdfFromJpeg(jpeg,width,height){return pdfFromPages([{jpeg,width,height}]);}
async function pngToJpeg(blob){
  const header=new DataView(await blob.slice(0,24).arrayBuffer()),width=header.getUint32(16),height=header.getUint32(20);
  if(!width||!height||width*height>16000000||width>8192||height>8192)throw Error('Ảnh quá lớn để xuất PDF nội bộ');
  const url=URL.createObjectURL(blob);
  try{
    const image=await new Promise((resolve,reject)=>{const el=new Image();el.onload=()=>resolve(el);el.onerror=()=>reject(Error('Không đọc được ảnh PNG'));el.src=url;});
    const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
    const ctx=canvas.getContext('2d');if(!ctx)throw Error('Không tạo được canvas PDF');
    ctx.fillStyle='#fff';ctx.fillRect(0,0,width,height);ctx.drawImage(image,0,0);
    const jpeg=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',0.92));
    canvas.width=0;canvas.height=0;
    if(!jpeg)throw Error('Không mã hóa được ảnh PDF');
    return {jpeg:new Uint8Array(await jpeg.arrayBuffer()),width,height};
  }finally{URL.revokeObjectURL(url);}
}
async function pngToPdf(blob){return new Blob([pdfFromPages([await pngToJpeg(blob)])],{type:'application/pdf'});}
function diagramPageIds(xml){
  const root=new DOMParser().parseFromString(xml,'application/xml').documentElement;
  if(root.localName==='mxGraphModel')return [null];
  const pages=[...root.children].filter(el=>el.localName==='diagram'),ids=pages.map(el=>el.getAttribute('id'));
  if(!pages.length||pages.length>30||(pages.length>1&&ids.some(id=>!id||id.length>256))||new Set(ids).size!==ids.length)throw Error('Không thể xác định trang hoặc sơ đồ vượt 30 trang');
  return ids;
}
function downloadBlob(blob,name){
  const url=URL.createObjectURL(blob),link=document.createElement('a');
  link.href=url;link.download=name;document.body.appendChild(link);link.click();link.remove();
  setTimeout(()=>URL.revokeObjectURL(url),60000);
}
function downloadXml(xml, name) {
  const url = URL.createObjectURL(new Blob([xml], { type: 'application/xml;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url; link.download = safeName(name);
  document.body.appendChild(link); link.click(); link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
function btn(label, click, style) {
  return h('button', { type: 'button', onClick: click,
    style: Object.assign({ padding: '8px 10px', minHeight: 44, borderRadius: 8,
      border: '1px solid #aeb8c5', background: '#fff', color: '#132438',
      font: '500 13px system-ui', cursor: 'pointer' }, style || {}) }, label);
}
function Icon({ size = 18 }) {
  return h('svg', { width: size, height: size, viewBox: '0 0 20 20', fill: 'none', 'aria-hidden': true },
    h('rect', { x: 1, y: 2, width: 6, height: 5, rx: 1, stroke: 'currentColor' }),
    h('rect', { x: 13, y: 2, width: 6, height: 5, rx: 1, stroke: 'currentColor' }),
    h('rect', { x: 7, y: 13, width: 6, height: 5, rx: 1, stroke: 'currentColor' }),
    h('path', { d: 'M7 4.5h6M10 4.5V13', stroke: 'currentColor' }));
}
function localUrl(prefix,nonce){
  if(typeof prefix!=='string'||!/^\/dsh-drawio\/runtime\/v\d+\.\d+\.\d+-[a-f0-9]{64}\/[a-f0-9]{48}$/.test(prefix)||!/^[a-f0-9]{48}$/.test(nonce))throw Error('Phiên editor nội bộ không hợp lệ');
  return prefix+'/index.html?embed=1&proto=json&spin=1&libraries=1&pages=1&saveAndExit=0&noExitBtn=1&suppressNewWindows=1&local=1&offline=1&stealth=1&pwa=0&dshBridge='+nonce;
}
function acceptLocalHandshake(event,win,nonce){
  if(!win||event.source!==win||event.origin!==ORIGIN||!event.data||event.data.kind!=='dsh-drawio:local-bridge-v1'||event.data.nonce!==nonce||event.ports?.length!==1||typeof event.ports[0].postMessage!=='function')return null;
  return event.ports[0];
}
function hostUrl(service,path){
  if(typeof service?.hostRouteUrl!=='function')return path;
  const url=new URL(service.hostRouteUrl(path.replace(/^\/+/,'')),window.location.href);
  if(url.origin!==window.location.origin)throw Error('DSH Host URL không cùng origin');
  return url.href;
}
async function readRawDiagram(service,props,signal){
  if(!props.scope?.sessionId||!workspaceFileKind(props.path))throw Error('Không xác định được tệp Draw.io');
  if(typeof props.size==='number'&&props.size>LIMIT||typeof props.largeFile?.size==='number'&&props.largeFile.size>LIMIT)throw Error('Tệp vượt giới hạn Draw.io 8 MiB');
  const params=new URLSearchParams({sessionId:props.scope.sessionId,path:props.path});
  if(props.scope.cwd)params.set('cwd',props.scope.cwd);
  const response=await fetch(hostUrl(service,'/sidebar/file?'+params.toString()),{method:'GET',credentials:'same-origin',cache:'no-store',signal,redirect:'error'});
  if(!response.ok)throw Error('Không đọc được tệp qua Better Sidebar (HTTP '+response.status+')');
  const length=Number(response.headers.get('content-length'));
  if(length>LIMIT){await response.body?.cancel();throw Error('Tệp vượt giới hạn Draw.io 8 MiB');}
  if(!response.body)throw Error('Host không trả nội dung tệp');
  const reader=response.body.getReader(),decoder=new TextDecoder('utf-8',{fatal:true});let size=0,xml='';
  try{for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>LIMIT)throw Error('Tệp vượt giới hạn Draw.io 8 MiB');xml+=decoder.decode(value,{stream:true});}xml+=decoder.decode();}
  catch(e){await reader.cancel().catch(()=>{});throw e;}finally{reader.releaseLock();}
  if(!validXml(xml))throw Error('Tệp đọc được không phải XML Draw.io hợp lệ');
  return {xml,name:safeName(props.title||props.path)};
}
async function workspaceRequest(scope,path,action,xml,version,signal,workspaceToken,service){
  if(!scope?.sessionId||!path)throw Error('Chưa có workspace session.');
  const res=await fetch(hostUrl(service,URL_EDITOR),{method:'POST',credentials:'same-origin',cache:'no-store',headers:{'Content-Type':'application/json'},signal,body:JSON.stringify({sessionId:scope.sessionId,path,action,xml,version,workspaceToken})});
  const data=await res.json().catch(()=>null);
  if(!res.ok||!data||typeof data.version!=='string')throw Object.assign(Error(data?.error||('Workspace HTTP '+res.status+(!res.headers.get('X-DSH-Drawio-API')&&[404,405].includes(res.status)?' — Host API chưa được cập nhật hoặc route chưa đăng ký':''))),{status:res.status});
  return data;
}
function newDiagramPath(parent,input){
  const raw=String(input||'').trim();
  if(!raw||/[\\/:<>|?*"\x00-\x1f]/.test(raw)||/[. ]$/.test(raw)||/^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(raw)||raw==='.'||raw==='..')throw Error('Tên tệp không hợp lệ');
  const file=/\.drawio(?:\.xml)?$/i.test(raw)?raw:raw+'.drawio';
  return parent?parent.replace(/[\\/]+$/,'')+'/'+file:file;
}
function imageSiblingPath(path,input,format='png'){
  if(!['png','svg','pdf'].includes(format))throw Error('Định dạng xuất không hợp lệ');
  const raw=String(input||'').trim();
  if(!raw||/[\\/:<>|?*"\x00-\x1f]/.test(raw)||/[. ]$/.test(raw)||/^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(raw)||raw==='.'||raw==='..')throw Error('Tên ảnh không hợp lệ');
  const file=raw.toLowerCase().endsWith('.'+format)?raw:raw+'.'+format,p=path.replace(/\\/g,'/'),i=p.lastIndexOf('/');
  return i<0?file:p.slice(0,i+1)+file;
}
function pngSiblingPath(path,input){return imageSiblingPath(path,input,'png');}
function siblingPath(path,input){const p=path.replace(/\\/g,'/');const i=p.lastIndexOf('/');return newDiagramPath(i<0?'':p.slice(0,i),input);}
// Session-local recovery only; persistence across reload is explicitly opt-in.
const draftCache=new Map(), recentDiagrams=new Map();
const DRAFT_LIMIT=8, RECENT_LIMIT=12;
const viewportCache=new Map();
function validView(data){
  if(!Number.isFinite(data?.scale)||data.scale<0.05||data.scale>8||!Number.isSafeInteger(data.currentPage)||data.currentPage<0||data.currentPage>=10000)return null;
  const result={scale:data.scale,page:data.currentPage},scroll=data.scroll;
  if(scroll&&Number.isFinite(scroll.x)&&Number.isFinite(scroll.y)&&Math.abs(scroll.x)<=1e7&&Math.abs(scroll.y)<=1e7)result.scroll={x:scroll.x,y:scroll.y};
  return result;
}
function viewState(key){if(!key)return null;if(viewportCache.has(key))return viewportCache.get(key);try{const v=JSON.parse(sessionStore()?.getItem('dsh-drawio:view:'+key)||'null');return v?validView({scale:v.scale,currentPage:v.page,scroll:v.scroll}):null;}catch{return null;}}
function rememberView(key,data){const v=validView(data);if(!key||!v)return;const old=viewState(key);if(!v.scroll&&old?.page===v.page&&old.scale===v.scale&&old.scroll)v.scroll=old.scroll;boundedSet(viewportCache,key,v,RECENT_LIMIT);try{sessionStore()?.setItem('dsh-drawio:view:'+key,JSON.stringify(v));}catch{}}
function draftKey(scope,path){return 'dsh-drawio:draft:'+JSON.stringify([scope?.sessionId,path]);}
function boundedSet(map,key,value,max){map.delete(key);map.set(key,value);while(map.size>max)map.delete(map.keys().next().value);}
function getDraft(key,storage){
  if(draftCache.has(key))return draftCache.get(key);
  try{const item=JSON.parse(storage?.getItem(key)||'null');return item&&typeof item.version==='string'&&validXml(item.xml)?item:null;}catch{return null;}
}
function setDraft(key,item,storage){
  if(item&&validXml(item.xml)&&typeof item.version==='string'){
    boundedSet(draftCache,key,item,DRAFT_LIMIT);
    if(storage){try{storage.setItem(key,JSON.stringify(item));return true;}catch{return false;}}
    return true;
  }
  draftCache.delete(key);try{storage?.removeItem(key);}catch{}return true;
}
function sessionStore(){try{return window.sessionStorage;}catch{return null;}}
function rememberRecent(scope,path){boundedSet(recentDiagrams,draftKey(scope,path),{scope:{sessionId:scope.sessionId},path},RECENT_LIMIT);}
function readPrefs(){
  try{const p=JSON.parse(window.localStorage.getItem('dsh-drawio:prefs')||'{}');return {lang:p.lang==='en'?'en':'vi',theme:['auto','light','dark'].includes(p.theme)?p.theme:'auto',compact:p.compact===true};}catch{return {lang:'vi',theme:'auto',compact:false};}
}
// DSH ThemePresenter projects the resolved snapshot to html.style.colorScheme
// and body[data-ds-dark-theme]. Fall back to browser preference outside DSH.
function hostTheme(){
  const scheme=document.documentElement.style.colorScheme;
  if(scheme==='dark'||scheme==='light')return scheme;
  if(document.body?.hasAttribute('data-ds-dark-theme'))return 'dark';
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches?'dark':'light';
}
function useHostTheme(){
  const [theme,setTheme]=React.useState(hostTheme);
  React.useEffect(()=>{
    const media=window.matchMedia?.('(prefers-color-scheme: dark)'),sync=()=>setTheme(hostTheme());
    const observer=new MutationObserver(sync);
    observer.observe(document.documentElement,{attributes:true,attributeFilter:['style']});
    if(document.body)observer.observe(document.body,{attributes:true,attributeFilter:['data-ds-dark-theme']});
    media?.addEventListener?.('change',sync);
    return()=>{observer.disconnect();media?.removeEventListener?.('change',sync);};
  },[]);
  return theme;
}
function savePrefs(p){try{window.localStorage.setItem('dsh-drawio:prefs',JSON.stringify(p));}catch{}}
async function aiRequest(input,signal,service){
  const r=await fetch(hostUrl(service,'/dsh-drawio/ai'),{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify(input),signal});
  const data=await r.json().catch(()=>null);if(!r.ok||!data)throw Error(data?.error||('AI HTTP '+r.status));return data;
}
function AiPanel({current,apply,close,scope,service}){
  const [models,setModels]=React.useState([]),[model,setModel]=React.useState(''),[operation,setOperation]=React.useState('generate'),[prompt,setPrompt]=React.useState('');
  const [visual,setVisual]=React.useState(false),[result,setResult]=React.useState(null),[error,setError]=React.useState(''),[busy,setBusy]=React.useState(false);
  const request=React.useRef(null),before=React.useRef(''),contextRequest=React.useRef(null);
  const [sessionContext,setSessionContext]=React.useState(''),[contextBusy,setContextBusy]=React.useState(false),[contextOpen,setContextOpen]=React.useState(false);
  React.useEffect(()=>{const c=new AbortController();aiRequest({action:'catalog'},c.signal,service).then(r=>{setModels(r.models||[]);}).catch(e=>{if(!c.signal.aborted)setError(e.message);});return()=>{c.abort();request.current?.abort();contextRequest.current?.abort();};},[]);
  async function loadContext(){
    if(!scope?.sessionId||contextBusy||busy)return;
    const c=new AbortController();contextRequest.current=c;setContextBusy(true);setError('');
    try{const r=await aiRequest({action:'context',sessionId:scope.sessionId},c.signal,service);if(!c.signal.aborted){setSessionContext(typeof r.context==='string'?r.context:'');setContextOpen(true);}}
    catch(e){if(!c.signal.aborted)setError(e.message);}
    finally{if(!c.signal.aborted)setContextBusy(false);}
  }
  async function generate(){
    if(busy||contextBusy||!model||!prompt.trim())return;
    const [provider,id]=JSON.parse(model),context=['edit','analyze'].includes(operation)?current():'';
    if(!window.confirm('Gửi yêu cầu'+(context?' và XML sơ đồ hiện tại':'')+(sessionContext?' cùng ngữ cảnh DSH đã xem trước':'')+' tới model '+id+' qua nhà cung cấp '+provider+'? Không tự động ghi workspace.'))return;
    const c=new AbortController();request.current=c;before.current=current();setBusy(true);setError('');setResult(null);setVisual(false);
    try{const r=await aiRequest({action:operation,provider,model:id,prompt:operation==='analyze'?prompt:prompt+'\nNative Draw.io style preferences: '+JSON.stringify(storedStyle('dsh-drawio:active-style'))+aiStyleGuidance(operation,storedStyle('dsh-drawio:active-style')),xml:context,sessionContext,consent:true},c.signal,service);if(!c.signal.aborted)setResult(r);}
    catch(e){if(!c.signal.aborted)setError(e.message);}
    finally{if(!c.signal.aborted)setBusy(false);}
  }
  return h('div',{style:{padding:8,borderBottom:'1px solid #ccd3dd',maxHeight:'45vh',overflow:'auto',display:'grid',gap:7}},
    h('div',{style:{display:'flex',gap:6,flexWrap:'wrap',alignItems:'center'}},h('strong',null,'AI Studio'),btn('Đóng',close),
      h('select',{value:model,onChange:e=>setModel(e.target.value),style:{maxWidth:'100%'}},h('option',{value:''},'Chọn model DSH'),models.map(m=>h('option',{key:JSON.stringify([m.provider,m.id]),value:JSON.stringify([m.provider,m.id])},m.name+' · '+m.provider))),
      h('select',{value:operation,onChange:e=>setOperation(e.target.value)},[['generate','Tạo sơ đồ'],['edit','Chỉnh sửa'],['analyze','Phân tích'],['markdown','Markdown'],['mermaid','Mermaid'],['mindmap','Mindmap'],['architecture','Kiến trúc từ mã nguồn']].map(([id,label])=>h('option',{key:id,value:id},label)))),
    h('textarea',{value:prompt,onChange:e=>setPrompt(e.target.value),placeholder:'Nhập yêu cầu hoặc dán nguồn cần chuyển đổi',rows:3,style:{width:'100%',boxSizing:'border-box'}}),
    scope?.sessionId?h('div',{style:{display:'flex',gap:6,flexWrap:'wrap'}},btn(contextBusy?'Đang đọc ngữ cảnh…':'Lấy ngữ cảnh phiên DSH',loadContext),contextOpen?btn('Xóa ngữ cảnh',()=>{setSessionContext('');setContextOpen(false);}):null):null,
    contextOpen?h('div',{style:{display:'grid',gap:4}},h('label',null,'Ngữ cảnh gần đây — kiểm tra, chỉnh sửa hoặc xóa trước khi gửi model'),h('textarea',{value:sessionContext,onChange:e=>setSessionContext(e.target.value),maxLength:24576,rows:5,style:{width:'100%',boxSizing:'border-box'},placeholder:'Không có nội dung hội thoại phù hợp'})):null,
    h('div',null,btn(busy?'Đang xử lý…':'Tạo đề xuất',generate),busy?btn('Hủy',()=>{request.current?.abort();setBusy(false);}):null),
    error?h('div',{role:'alert'},error):null,
    result?h('div',null,h('strong',null,result.kind==='analysis'?'Phân tích':'Xem trước XML đề xuất'),
      result.kind==='proposal'?h('details',null,h('summary',null,'XML trước thay đổi'),h('pre',{style:{whiteSpace:'pre-wrap',wordBreak:'break-all',maxHeight:120,overflow:'auto'}},before.current)):null,
      h('pre',{style:{whiteSpace:'pre-wrap',wordBreak:'break-all',maxHeight:180,overflow:'auto'}},result.text),
      result.kind==='proposal'&&validXml(result.text)?btn(visual?'Ẩn so sánh':'So sánh trực quan',()=>setVisual(v=>!v)):null,
      visual&&result.kind==='proposal'&&validXml(result.text)?h('div',{style:{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(min(100%,260px),1fr))',gap:8}},...[[before.current,'Trước'],[result.text,'Sau']].map(([value,title])=>h('div',{key:title},h('strong',null,title),h('div',{style:{height:300,border:'1px solid #aeb8c5'}},h(Page,{initialXml:value,initialName:title,previewOnly:true}))))):null,
      result.kind==='proposal'?btn('Áp dụng đề xuất',()=>{if(current()!==before.current){setError('Sơ đồ đã thay đổi kể từ khi gửi yêu cầu; hãy tạo đề xuất mới.');return;}if(!validXml(result.text)){setError('XML đề xuất không hợp lệ');return;}if(window.confirm('Áp dụng vào bản nháp hiện tại? Tệp workspace chỉ đổi khi bạn lưu.')){apply(result.text);setResult(null);}}):null):null);
}
// Native Style Studio. Presets affect basic shapes, not graph structure.
const DEFAULT_STYLE_ID='explainer';
// Token snapshot of oh-my-data's Soft Pastel Explainer Design System v1.0.0.
const STYLE_PRESETS=[
 ['explainer','Soft Pastel Explainer','#E5EFFB','#FFF2DC','#E6F3E8','#FCE9E6','#91A9C5','#243447',1],
 ['pastel','Soft Pastel Workflow (legacy)','#DAE8FC','#FFF2CC','#D5E8D4','#F8CECC','#6C8EBF','#333333',1],
 ['minimal','Modern Minimal','#F8FAFC','#E2E8F0','#F1F5F9','#F8FAFC','#64748B','#334155',1],
 ['corporate','Corporate Blue','#164E83','#2878B8','#164E83','#164E83','#164E83','#FFFFFF',0],
 ['dark','Dark Tech','#1E293B','#312E81','#134E4A','#1E293B','#38BDF8','#E2E8F0',1],
 ['mono','Monochrome','#FFFFFF','#FFFFFF','#FFFFFF','#FFFFFF','#222222','#222222',0],
 ['sketch','Hand-drawn','#FDF0C5','#E7E0FC','#DBEBDC','#FDF0C5','#454545','#333333',1],
 ['gradient','Modern Gradient','#4338CA','#6D28D9','#0F766E','#4338CA','#6366F1','#FFFFFF',1],
 ['blueprint','Engineering Blueprint','#194C79','#194C79','#194C79','#194C79','#9CD7FF','#FFFFFF',0]
];
function styleSettings(id,p={}){
 const [key,name,fill,decision,storage,start,stroke,font,rounded]=STYLE_PRESETS.find(x=>x[0]===id)||STYLE_PRESETS[0];
 const roleColors={explainer:[fill,decision,storage,start,'#F0E8F8'],pastel:[fill,decision,storage,start,'#E1D5E7'],minimal:[fill,decision,storage,'#E2E8F0','#EDE9F5'],corporate:[fill,decision,'#176A73','#2C467C','#504A85'],dark:[fill,decision,storage,'#562D45','#423660'],mono:[fill,'#E5E5E5','#F3F3F3','#D4D4D4','#EAEAEA'],sketch:[fill,decision,storage,'#F8D8CE','#E7D9F4'],gradient:[fill,decision,storage,'#9D174D','#5B21B6'],blueprint:[fill,'#1E5B89','#235E71','#354B78','#3E477B']}[key];
 return {fill:roleColors[0],decision:roleColors[1],storage:roleColors[2],start:roleColors[3],violet:roleColors[4],stroke,font,decisionStroke:key==='explainer'?'#C5A46C':key==='pastel'?'#D6B656':stroke,storageStroke:key==='explainer'?'#94B59B':key==='pastel'?'#82B366':stroke,startStroke:key==='explainer'?'#C99C96':key==='pastel'?'#B85450':stroke,violetStroke:key==='explainer'?'#B7A2CD':key==='pastel'?'#9673A6':stroke,rounded:p.rounded??rounded,width:p.width??(key==='explainer'?1.5:1.2),fontSize:p.fontSize??12,curved:p.curved??0,sketch:key==='sketch'?1:0,gradient:key==='gradient'?'#7C3AED':'none',mode:p.mode||'semantic'};
}
function readStylePrefs(){
 try{const p=JSON.parse(localStorage.getItem('dsh-drawio:style')||'{}');return {id:STYLE_PRESETS.some(x=>x[0]===p.id)?p.id:DEFAULT_STYLE_ID,width:Number.isFinite(p.width)&&p.width>=.5&&p.width<=4?p.width:styleSettings(STYLE_PRESETS.some(x=>x[0]===p.id)?p.id:DEFAULT_STYLE_ID).width,fontSize:Number.isInteger(p.fontSize)&&p.fontSize>=9&&p.fontSize<=24?p.fontSize:12,rounded:p.rounded===0?0:1,curved:p.curved===1?1:0};}catch{return {id:DEFAULT_STYLE_ID,width:styleSettings(DEFAULT_STYLE_ID).width,fontSize:12,rounded:1,curved:0};}
}
const STYLE_COLORS=['fill','decision','storage','start','stroke','font','decisionStroke','storageStroke','startStroke'];
function checkedStyle(s){
 if(!s||!STYLE_COLORS.every(k=>typeof s[k]==='string'&&/^#[0-9a-f]{6}$/i.test(s[k]))||!Number.isFinite(s.width)||s.width<.5||s.width>4||!Number.isInteger(s.fontSize)||s.fontSize<9||s.fontSize>24||!['rounded','curved','sketch'].every(k=>[0,1].includes(s[k]))||!(s.gradient==='none'||typeof s.gradient==='string'&&/^#[0-9a-f]{6}$/i.test(s.gradient)))throw Error('Preset không hợp lệ');
 return {...Object.fromEntries([...STYLE_COLORS,'width','fontSize','rounded','curved','sketch','gradient'].map(k=>[k,s[k]])),...Object.fromEntries(['violet','violetStroke'].filter(k=>typeof s[k]==='string'&&/^#[0-9a-f]{6}$/i.test(s[k])).map(k=>[k,s[k]])),mode:['semantic','uniform','keep','colors'].includes(s.mode)?s.mode:'semantic'};
}
function storedStyle(key){try{return checkedStyle(JSON.parse(localStorage.getItem(key)||'null'));}catch{return styleSettings(DEFAULT_STYLE_ID,key==='dsh-drawio:new-style'?{fontSize:16}:{});}}
function aiStyleGuidance(operation,style){
 const chosen=style.fill==='#E5EFFB'&&style.stroke==='#91A9C5'&&style.font==='#243447';
 if(!chosen||operation==='edit'||operation==='analyze')return '';
 return '\nSoft Pastel Explainer v1.0.0: choose a topology from the content (comparison, architecture, process/loop, hierarchy, interaction, timeline); use native editable flat cards, subtle rounded corners, meaningful shapes, clear title and text hierarchy, semantic colors, white background, grid=0, no shadow/gradient or decorative wavy document shapes. Keep orthogonal routes clear of labels and nodes, explicit ports at boundaries, and adaptive canvas sized after layout. Preserve meaning; do not force a template or 16:9.';
}
function storeStyle(key,value){localStorage.setItem(key,JSON.stringify(checkedStyle(value)));}
function readLibrary(){try{const a=JSON.parse(localStorage.getItem('dsh-drawio:style-library')||'[]');return Array.isArray(a)?a.slice(0,30).flatMap(x=>{try{return typeof x.name==='string'&&x.name.trim()?[{name:x.name.slice(0,60),style:checkedStyle(x.style),favorite:x.favorite===true}]:[];}catch{return [];}}):[];}catch{return [];}}
function StyleThumb({style:s}){
 return h('svg',{viewBox:'0 0 120 56',width:'120',height:'56','aria-hidden':true,style:{display:'block',width:'100%',height:56,background:'#fff'}},
 h('path',{d:'M60 19 V26 H26 V34 M60 26 H94 V34',stroke:s.stroke,fill:'none',strokeWidth:1.2}),
 h('rect',{x:41,y:5,width:38,height:14,rx:s.rounded?3:0,fill:s.start,stroke:s.startStroke}),
 h('rect',{x:7,y:34,width:38,height:15,rx:s.rounded?3:0,fill:s.fill,stroke:s.stroke}),
 h('rect',{x:75,y:34,width:38,height:15,rx:s.rounded?3:0,fill:s.storage,stroke:s.storageStroke}));
}
function PreviewRaster({xml,page,label,service}){
 const [image,setImage]=React.useState(null),[failure,setFailure]=React.useState(''),url=React.useRef(null);
 React.useEffect(()=>()=>{if(url.current)URL.revokeObjectURL(url.current);},[]);
 return image?h('img',{src:image,alt:label,draggable:false,style:{display:'block',width:'100%',height:'auto',minWidth:0}}):failure?h('div',{role:'alert'},failure):h('div',null,h('small',{role:'status'},'Đang render '+label+'…'),h('div',{style:{position:'absolute',left:-12000,top:0,width:1000,height:800,overflow:'hidden'},'aria-hidden':true},h(Page,{initialXml:xml,initialPage:page,previewOnly:true,rasterPreview:true,service,onRaster:blob=>{url.current=URL.createObjectURL(blob);setImage(url.current);},onRasterError:setFailure})));
}
function StyleCompare({result,service,close,error,busy,wide,toggleWide}){
 const [mode,setMode]=React.useState('after'),[zoom,setZoom]=React.useState(100),pan=React.useRef([]);
 function sync(e,i){const other=pan.current[1-i];if(other&&Math.abs(other.scrollLeft-e.currentTarget.scrollLeft)>1)other.scrollLeft=e.currentTarget.scrollLeft;if(other&&Math.abs(other.scrollTop-e.currentTarget.scrollTop)>1)other.scrollTop=e.currentTarget.scrollTop;}
 return h('div',{className:'dsh-style-compare',role:'dialog','aria-label':'So sánh style',style:{position:'absolute',inset:0,zIndex:5,background:'#fff',color:'#17212c',display:'flex',flexDirection:'column'}},
 h('header',{className:'dsh-style-compare-bar'},btn('Đóng xem trước',close),h('div',{className:'dsh-compare-segments'},...['before','both','after'].map((id,i)=>h('button',{type:'button',key:id,'aria-pressed':mode===id,onClick:()=>setMode(id)},['Trước','So sánh','Sau'][i]))),btn('−',()=>setZoom(v=>Math.max(50,v-25))),h('span',{className:'dsh-zoom-value'},zoom+'%'),btn('+',()=>setZoom(v=>Math.min(400,v+25))),btn('Vừa khung',()=>setZoom(100)),btn(wide?'Hiện Style':'Rộng hơn',toggleWide)),
 !result?h('div',{role:error?'alert':'status',style:{padding:16}},error||(busy?'Đang render sơ đồ với style mới…':'Đang chờ bản xem trước…')):h('div',{style:{display:'flex',flex:1,minHeight:0,minWidth:0,position:'relative'}},...['before','after'].map((id,i)=>h('div',{key:id,style:{display:mode==='both'||mode===id?'flex':'none',flex:1,minWidth:0,flexDirection:'column',borderRight:'1px solid #ddd'}},h('small',{style:{padding:'3px 6px',flexShrink:0}},i?'Sau · '+(result.presetName||'Style đã chọn'):'Trước · Bản gốc'),h('div',{ref:el=>pan.current[i]=el,onScroll:e=>sync(e,i),style:{overflow:'auto',flex:1,minHeight:0,background:'#f4f6f8'}},h('div',{style:{width:zoom+'%',minWidth:0}},(mode==='both'||mode===id)?h(PreviewRaster,{key:result.id+id,xml:result[id],page:result.page||0,label:i?'Sau':'Trước',service}):null))))));
}
function StylePanel({apply,close,command,result,restore,canRestore,service,revision,previewError,previewBusy,showCompare,compareOpen,runtimeCompatible}){
 const [p,setP]=React.useState(readStylePrefs),[scope,setScope]=React.useState('page'),[tab,setTab]=React.useState('presets'),[mode,setMode]=React.useState('semantic'),[instant,setInstant]=React.useState(true);
 const [custom,setCustom]=React.useState(null),[library,setLibrary]=React.useState(readLibrary),[name,setName]=React.useState(''),[json,setJson]=React.useState(''),[notice,setNotice]=React.useState(''),[favorites,setFavorites]=React.useState(false),[lock,setLock]=React.useState(false);
 const s={...(custom?{...custom,width:p.width,fontSize:p.fontSize,rounded:p.rounded,curved:p.curved}:styleSettings(p.id,p)),mode};
 const presetName=custom?(name||'Tùy chỉnh'):(STYLE_PRESETS.find(x=>x[0]===p.id)?.[1]||'Soft Pastel Explainer');
 const fingerprint=JSON.stringify(s)+'|'+scope;
 React.useEffect(()=>{command('cancelPreview');if(!instant)return;const timer=setTimeout(()=>command('preview',s,scope,presetName),400);return()=>clearTimeout(timer);},[fingerprint,revision,instant]);
 function useStyle(v){v=checkedStyle(v);setCustom(v);change({...p,width:v.width,fontSize:v.fontSize,rounded:v.rounded,curved:v.curved});}
 React.useEffect(()=>{if(result?.kind==='extract'){try{useStyle(result.style);}catch(e){setNotice(e.message);}}},[result]);
 React.useEffect(()=>{try{storeStyle('dsh-drawio:active-style',s);}catch{}},[custom,p]);
 function saveLibrary(a){setLibrary(a);try{localStorage.setItem('dsh-drawio:style-library',JSON.stringify(a));}catch{setNotice('Không lưu được thư viện qua reload');}}
 function savePreset(){const n=name.trim().slice(0,60);if(!n||library.length>=30&&!library.some(x=>x.name===n)){setNotice('Nhập tên hoặc xóa preset cũ (tối đa 30)');return;}saveLibrary([...library.filter(x=>x.name!==n),{name:n,style:checkedStyle(s),favorite:library.find(x=>x.name===n)?.favorite||false}]);setNotice('Đã lưu '+n);}

 function change(next){setP(next);try{localStorage.setItem('dsh-drawio:style',JSON.stringify(next));}catch{}}
 return h('aside',{className:'dsh-style-inspector','aria-label':'Style Studio'},
  h('header',{className:'dsh-style-header'},h('strong',null,'Style Studio'),btn('Đóng',close,{minHeight:36})),
  h('nav',{className:'dsh-style-tabs'},...[['presets','Phong cách'],['custom','Tùy chỉnh'],['personal','Cá nhân']].map(([id,label])=>h('button',{key:id,type:'button','aria-pressed':tab===id,onClick:()=>setTab(id)},label))),
  h('div',{className:'dsh-style-scroll'},
   tab==='presets'?h('div',{className:'dsh-style-presets'},...STYLE_PRESETS.map(item=>{const v=styleSettings(item[0]);return h('button',{key:item[0],type:'button','aria-pressed':!custom&&item[0]===p.id,onClick:()=>{setCustom(null);change({...p,id:item[0],rounded:item[8]});if(instant&&runtimeCompatible)showCompare();}},h(StyleThumb,{style:v}),h('span',null,item[1]));})):null,
   tab==='custom'?h('div',{className:'dsh-style-fields'},
    h('label',null,'Độ dày viền: '+p.width.toFixed(1)+' px',h('input',{type:'range',min:.5,max:4,step:.1,value:p.width,onChange:e=>change({...p,width:Number(e.target.value)})})),
    h('label',null,'Cỡ chữ cơ sở: '+p.fontSize+' px',h('input',{type:'range',min:9,max:24,step:1,value:p.fontSize,onChange:e=>change({...p,fontSize:Number(e.target.value)})})),
    h('label',null,h('input',{type:'checkbox',checked:!!p.rounded,onChange:e=>change({...p,rounded:e.target.checked?1:0})}),' Bo góc'),
    h('label',null,h('input',{type:'checkbox',checked:!!p.curved,onChange:e=>change({...p,curved:e.target.checked?1:0})}),' Đường nối cong'),
    h('div',{className:'dsh-style-colors'},...[...STYLE_COLORS,'violet','violetStroke'].map(k=>h('label',{key:k},k,h('input',{type:'color',value:s[k]||s.fill,onChange:e=>setCustom({...s,[k]:e.target.value})})))),
    h('label',null,h('input',{type:'checkbox',checked:lock,onChange:e=>{setLock(e.target.checked);command('default',e.target.checked?s:null,'page');}}),' Giữ style node mới')):null,
   tab==='personal'?  h('div',{className:'dsh-style-fields'},
   h('div',{style:{display:'flex',flexWrap:'wrap',gap:8}},...STYLE_COLORS.map(k=>h('label',{key:k,style:{display:'grid',fontSize:12}},k,h('input',{type:'color',value:s[k],onChange:e=>setCustom({...s,[k]:e.target.value})})))),
   h('input',{value:name,onChange:e=>setName(e.target.value),placeholder:'Tên preset',maxLength:60}),btn('Lưu preset',savePreset),
   h('label',null,h('input',{type:'checkbox',checked:favorites,onChange:e=>setFavorites(e.target.checked)}),' Chỉ yêu thích'),
   ...library.filter(x=>!favorites||x.favorite).map(x=>h('div',{key:x.name,style:{display:'flex',flexWrap:'wrap',gap:5}},btn(x.name,()=>{useStyle(x.style);setName(x.name);}),btn(x.favorite?'Bỏ yêu thích':'Yêu thích',()=>saveLibrary(library.map(y=>y.name===x.name?{...y,favorite:!y.favorite}:y))),btn('Xóa '+x.name,()=>saveLibrary(library.filter(y=>y.name!==x.name))))),
   h('textarea',{rows:3,value:json,onChange:e=>setJson(e.target.value),maxLength:16384,placeholder:'JSON preset',style:{width:'100%',boxSizing:'border-box'}}),
   btn('Nhập JSON',()=>{try{if(json.length>16384)throw Error('JSON quá lớn');const d=JSON.parse(json);if(d.version!==1)throw Error('Phiên bản không hỗ trợ');useStyle(d.style);setName(typeof d.name==='string'?d.name.slice(0,60):'Preset nhập');setNotice('Đã nhập; nhấn Lưu preset nếu muốn giữ.');}catch(e){setNotice(e.message);}}),
   btn('Xuất JSON',()=>{const d=JSON.stringify({version:1,name:name||'Style',style:checkedStyle(s)},null,2);setJson(d);downloadBlob(new Blob([d],{type:'application/json'}),'drawio-style.json');}),
   btn('Trích xuất style vùng chọn',()=>command('extract',s,'selected')),btn('Đặt mặc định sơ đồ mới',()=>{try{storeStyle('dsh-drawio:new-style',s);setNotice('Đã đặt mặc định');}catch(e){setNotice(e.message);}})):null,
   notice?h('small',{role:'status'},notice):null,
   result?.kind==='preview'?h('div',{className:'dsh-style-preview-info'},h('small',null,'Thay đổi: '+result.stats.nodes+' node · '+result.stats.edges+' dây · Bỏ qua '+result.stats.skipped+' · Giữ nguyên '+result.stats.unchanged),result.count===0?h('small',null,'Không có thay đổi; thử preset khác hoặc kiểm tra vùng chọn.'):null,null):null),
  h('div',{className:'dsh-style-footer'},
   h('label',null,'Phạm vi',h('select',{value:scope,onChange:e=>setScope(e.target.value)},h('option',{value:'page'},'Trang hiện tại'),h('option',{value:'selected'},'Các node / dây được chọn'),h('option',{value:'document'},'Toàn bộ tài liệu'))),
   h('label',null,'Chế độ màu',h('select',{value:mode,onChange:e=>setMode(e.target.value)},h('option',{value:'semantic'},'Semantic — giữ nhóm màu'),h('option',{value:'uniform'},'Uniform — đồng nhất'),h('option',{value:'keep'},'Keep Colors — giữ màu'),h('option',{value:'colors'},'Colors Only — chỉ đổi màu'))),
   h('label',null,h('input',{type:'checkbox',checked:instant,onChange:e=>setInstant(e.target.checked)}),' Xem trước tức thì'),
   !runtimeCompatible?h('small',{role:'alert'},'Engine Style chưa đồng bộ. Dừng DSH hoàn toàn, khởi động lại và mở lại tệp.'):previewBusy?h('small',{role:'status'},'Đang tạo preview…'):previewError?h('small',{role:'alert'},previewError):null,
   h('div',{className:'dsh-style-actions'},btn('Xem trước',()=>{command('preview',s,scope,presetName);showCompare();}),btn('Áp dụng style',()=>apply(s,scope),{fontWeight:700,background:'#334155',color:'#fff'})),
   canRestore?btn('Khôi phục toàn tài liệu',restore):null));
}

function Page({initialXml, initialName, initialPage=0, previewOnly=false, rasterPreview=false,onRaster,onRasterError, workspaceCopy=false, workspace=null, onToolbarState, onToolbarControls, service, scope}={}) {
  const frame=React.useRef(null),picker=React.useRef(null),port=React.useRef(null),sessionRef=React.useRef(null);
  const exportTimer=React.useRef(null),startRef=React.useRef(null),life=React.useRef({}),xml=React.useRef(initialXml ?? blank()),name=React.useRef(initialName ?? 'diagram.drawio');
  const modified=React.useRef(false),ready=React.useRef(false),loading=React.useRef(false),pending=React.useRef(false);
  const docEpoch=React.useRef(0),fileEpoch=React.useRef(0),saving=React.useRef(false),base=React.useRef(workspace?.version),savedXml=React.useRef(initialXml),active=React.useRef(true),autoRef=React.useRef(false),autoTimer=React.useRef(null),saveRef=React.useRef(null);
  const [auto,setAuto]=React.useState(false),[saveState,setSaveState]=React.useState('idle');
  const [quick,setQuick]=React.useState(false),[toolHeight,setToolHeight]=React.useState(()=>{try{return Math.max(20,Math.min(65,Number(localStorage.getItem('dsh-drawio:tool-height'))||35));}catch{return 35;}});
  const [prefs,setPrefs]=React.useState(readPrefs),[readOnly,setReadOnly]=React.useState(previewOnly),[documents,setDocuments]=React.useState(false),[paste,setPaste]=React.useState(''),[aiOpen,setAiOpen]=React.useState(false),[exportMenu,setExportMenu]=React.useState(false),[settings,setSettings]=React.useState(false),[expanded,setExpanded]=React.useState(false),[persistDraft,setPersistDraft]=React.useState(false);
  const readOnlyRef=React.useRef(previewOnly),draftPersistRef=React.useRef(false),prefsRef=React.useRef(prefs),rootEl=React.useRef(null);
  const key=workspace?draftKey(workspace.scope,workspace.workspaceToken+':'+workspace.path):null;
  const recoveryRef=React.useRef(null),templateRequest=React.useRef(null);
  const [thumbnail,setThumbnail]=React.useState(null),[styleOpen,setStyleOpen]=React.useState(false),[styleResult,setStyleResult]=React.useState(null),[styleBackup,setStyleBackup]=React.useState(null);
   const [runtimeCompatible,setRuntimeCompatible]=React.useState(true),[compareWide,setCompareWide]=React.useState(false),[compareOpen,setCompareOpen]=React.useState(false),[previewRevision,setPreviewRevision]=React.useState(0),[previewBusy,setPreviewBusy]=React.useState(false),[previewError,setPreviewError]=React.useState('');
   const previewRequest=React.useRef(null),previewTimer=React.useRef(null),previewPage=React.useRef(-1),styleProtocolRef=React.useRef(0);
   const styleBackupRef=React.useRef(null),newStyleRef=React.useRef((!initialXml||isNewBlank(initialXml))&&!previewOnly?storedStyle('dsh-drawio:new-style'):null);
  const thumbnailUrl=React.useRef(null);
  React.useEffect(()=>()=>{if(thumbnailUrl.current)URL.revokeObjectURL(thumbnailUrl.current);},[]);
  function keepDraft(next){if(!key)return;if(!setDraft(key,{xml:next,version:base.current},draftPersistRef.current?sessionStore():null))setStatus('Không đủ bộ nhớ để lưu nháp qua reload; bản nháp trong bộ nhớ vẫn được giữ');}
  function removeDraft(){if(key)setDraft(key,null,sessionStore());}
  function changePrefs(p){if(modified.current&&!window.confirm('Đổi cấu hình sẽ khởi động lại editor với bản XML nhận gần nhất. Tiếp tục?'))return;prefsRef.current=p;setPrefs(p);savePrefs(p);setAttempt(v=>v+1);}
  const [session,setSession]=React.useState(null),[attempt,setAttempt]=React.useState(0);
  const currentHostTheme=useHostTheme(),effectiveTheme=prefs.theme==='auto'?currentHostTheme:prefs.theme;
  const editorThemeRef=React.useRef(null);
  const [label,setLabel]=React.useState(name.current),[dirty,setDirty]=React.useState(false);
  const [status,setStatus]=React.useState('Đang mở editor nội bộ…'),[error,setError]=React.useState('');
  function updateXml(next,changed) {
    if(!validXml(next)){setError('XML không hợp lệ hoặc quá 8 MiB');return false;}
    if(xml.current!==next&&thumbnailUrl.current){URL.revokeObjectURL(thumbnailUrl.current);thumbnailUrl.current=null;setThumbnail(null);}
    if(xml.current!==next){previewRequest.current=null;clearTimeout(previewTimer.current);setPreviewBusy(false);setStyleResult(null);setPreviewRevision(v=>v+1);}xml.current=next;changed=workspace ? next!==savedXml.current : changed;modified.current=changed;setDirty(changed);setError('');if(key){if(changed)keepDraft(next);else removeDraft();}return true;
  }
  function send(action) {
    if(!port.current||life.current.invalid)return false;
    try{port.current.postMessage(JSON.stringify(action));return true;}
    catch{setError('Kết nối editor đã mất. Hãy thử lại.');return false;}
  }
  function clearPending(){clearTimeout(exportTimer.current);pending.current=false;}
  function requestExport(options,request){
    const id=Array.from(crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,'0')).join('');
    pending.current={...request,id};
    if(!send({action:'export',...options,dshRequestId:id})){clearPending();return false;}
    exportTimer.current=setTimeout(()=>{if(pending.current?.id===id){clearPending();setError('Editor không phản hồi yêu cầu xuất. Thử lại hoặc tải bản nháp.');setStatus('Xuất thất bại');}},20000);
    return true;
  }
  function loadEditor(){
    if(!ready.current)return;
    clearPending();loading.current=true;
    const view=viewState(key);
    if(!send({action:'load',xml:xml.current,title:name.current,autosave:1,...(view?{scale:view.scale,...(view.scroll?{scroll:view.scroll}:{})}:{fit:1}),zoomEvents:true,readOnly:readOnlyRef.current}))loading.current=false;
  }
  function applyStyle(style,scope){if(scope==='document'&&!window.confirm('Áp dụng mọi trang? Lịch sử Undo gốc sẽ được đặt lại. Có thể khôi phục snapshot trước khi sửa tiếp.'))return;styleCommand(scope==='document'?'document':'apply',style,scope);}
  function styleCommand(kind,style,scope,presetName){
    if(kind==='cancelPreview'){previewRequest.current=null;clearTimeout(previewTimer.current);setPreviewBusy(false);setPreviewError('');setStyleResult(v=>v?.kind==='preview'?null:v);return;}
    if(styleProtocolRef.current!==2){const message='Engine Style chưa đồng bộ với giao diện. Dừng DSH hoàn toàn, khởi động lại, tải lại trình duyệt và mở lại tệp.';setPreviewError(message);if(kind!=='preview')setError(message);return;}
    if(kind==='preview'){
      if(!ready.current||loading.current||readOnlyRef.current){setPreviewError('Editor chưa sẵn sàng');return;}
      const id=Array.from(crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,'0')).join('');
      clearTimeout(previewTimer.current);previewRequest.current={id,epoch:docEpoch.current,presetName};setStyleResult(v=>v?.kind==='preview'?null:v);setPreviewBusy(true);setPreviewError('');
      if(!send({action:'dshApplyStyle',kind,style,scope,dshRequestId:id,styleProtocol:2})){previewRequest.current=null;setPreviewBusy(false);return;}
      previewTimer.current=setTimeout(()=>{if(previewRequest.current?.id===id){previewRequest.current=null;setPreviewBusy(false);setPreviewError('Không nhận được preview; thử lại.');}},20000);return;
    }
    if(!ready.current||loading.current||pending.current||saving.current||readOnlyRef.current){setError('Editor chưa sẵn sàng để áp dụng style');return;}
    const id=Array.from(crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,'0')).join('');
    pending.current={id,epoch:docEpoch.current,mode:'style',kind,prior:xml.current};
    if(!send({action:'dshApplyStyle',kind,style,scope,dshRequestId:id,styleProtocol:2})){clearPending();return;}
    setStatus('Đang áp dụng style…');
    exportTimer.current=setTimeout(()=>{if(pending.current?.id===id){clearPending();setError('Không nhận được phản hồi style. Kiểm tra sơ đồ trước khi thử lại.');}},20000);
  }
  function restoreStyleDocument(){
    const backup=styleBackupRef.current;
    if(!backup||xml.current!==backup.after||loading.current||pending.current||saving.current){setError('Không thể khôi phục: sơ đồ đã thay đổi sau lần áp dụng.');return;}
    if(!window.confirm('Khôi phục snapshot trước khi đổi toàn tài liệu?'))return;
    styleBackupRef.current=null;setStyleBackup(null);docEpoch.current++;updateXml(backup.before,true);loadEditor();
  }
  function nativeAction(actionName){
    if(!ready.current||loading.current||pending.current||saving.current||readOnlyRef.current&&!['zoomIn','zoomOut'].includes(actionName))return;
    send({action:'invokeAction',actionName});
  }
  function canDiscard(){
    return !modified.current||window.confirm('Có thay đổi chưa tải về. Bạn muốn bỏ thay đổi?');
  }
  function replaceDoc(next,fileName){
    if(!updateXml(next,false))return;
     newStyleRef.current=isNewBlank(next)?storedStyle('dsh-drawio:new-style'):false;
    styleBackupRef.current=null;setStyleBackup(null);setStyleResult(null);
    docEpoch.current++;pending.current=false;
    name.current=fileName;setLabel(fileName);loadEditor();
  }
  function newFile(){
    if(readOnlyRef.current||pending.current||loading.current||!canDiscard())return;
    fileEpoch.current++;replaceDoc(blank(),'diagram.drawio');setStatus('Sơ đồ mới');
  }
  async function openFile(event){
    const file=event.target.files&&event.target.files[0];
    event.target.value='';
    if(readOnlyRef.current||pending.current||loading.current||!file||!canDiscard())return;
    if(file.size>LIMIT){setError('Tệp quá 8 MiB');return;}
    const request=++fileEpoch.current,epoch=docEpoch.current;
    try{
      const next=await file.text();
      if(request!==fileEpoch.current||epoch!==docEpoch.current)return;
      if(!validXml(next)){setError('Chỉ chấp nhận XML Draw.io hợp lệ, không có DOCTYPE/ENTITY');return;}
      if(!canDiscard())return;
      replaceDoc(next,safeName(file.name));setStatus('Đã mở '+name.current);
    }catch(e){setError('Không mở được tệp: '+String(e&&e.message||e));}
  }
  async function persist(next,mode,path){
    if(!workspace||readOnlyRef.current||saving.current||!validXml(next))return;
    saving.current=true;setSaveState('saving');setStatus('Đang lưu workspace…');
    const epoch=docEpoch.current;
    try{
      const result=await workspaceRequest(workspace.scope,path,mode,next,mode==='save'?base.current:undefined,undefined,workspace.workspaceToken,service);
      if(!active.current||epoch!==docEpoch.current)return;
      if(mode==='save'){
        base.current=result.version;savedXml.current=next;
        const changed=xml.current!==next;modified.current=changed;setDirty(changed);if(changed)keepDraft(xml.current);else removeDraft();
        setStatus(changed?'Đã lưu phiên bản trước; còn thay đổi':'Đã lưu workspace');
      }else{
        setStatus('Đã tạo '+result.path+' · tệp gốc giữ nguyên');
        workspace.open?.(result.path);
      }
      setSaveState('saved');
    }catch(e){
      if(!active.current)return;
      setSaveState('failed');setError(e.status===409?'Xung đột: tệp đã thay đổi hoặc tồn tại. Bản đang sửa vẫn được giữ. Tải bản sao hoặc Save As.':String(e.message||e));
      setStatus('Chưa lưu workspace');
      autoRef.current=false;setAuto(false);
    }finally{saving.current=false;}
  }
  function requestWorkspaceSave(mode='save',path=workspace?.path){
    if(!workspace||readOnlyRef.current||saving.current||loading.current||pending.current)return;
    if(!ready.current){setError('Editor chưa sẵn sàng; không ghi bản XML cũ.');return;}
    if(!requestExport({format:'xml'},{epoch:docEpoch.current,name:name.current,mode,path}))return;
    setStatus('Đang lấy XML mới nhất…');
  }
  saveRef.current=requestWorkspaceSave;
  function toggleReadOnly(){
    if(loading.current||pending.current||saving.current)return;
    if(modified.current&&!window.confirm('Chuyển chế độ dùng bản XML gần nhất đã nhận từ editor. Tiếp tục?'))return;
    readOnlyRef.current=!readOnlyRef.current;setReadOnly(readOnlyRef.current);loadEditor();
  }
  function importClipboard(){
    if(readOnlyRef.current||loading.current||pending.current||saving.current)return;
    if(!validXml(paste)){setError('XML clipboard không hợp lệ');return;}
    if(!window.confirm('Thay nội dung bản nháp hiện tại bằng XML đã dán?'))return;
    docEpoch.current++;updateXml(paste,true);loadEditor();setPaste('');setDocuments(false);setStatus('Đã nhập XML vào bản nháp');
  }
  async function loadTemplate(){
    if(!workspace||readOnlyRef.current||loading.current||pending.current||saving.current)return;
    const path=window.prompt('Đường dẫn tệp mẫu .drawio trong workspace');if(path===null)return;
    const epoch=docEpoch.current,prior=xml.current;
    try{const data=await workspaceRequest(workspace.scope,path,'read',undefined,undefined,undefined,undefined,service);if(!active.current||epoch!==docEpoch.current||xml.current!==prior)return;
      if(data.workspaceToken!==workspace.workspaceToken||!validXml(data.xml))throw Error('Mẫu không hợp lệ hoặc workspace đã thay đổi');
      if(!window.confirm('Nạp mẫu vào bản nháp? Tệp mẫu không bị thay đổi.'))return;
      docEpoch.current++;updateXml(data.xml,true);loadEditor();setDocuments(false);setStatus('Đã nạp mẫu vào bản nháp');
    }catch(e){setError(e.message);}
  }
  function saveAs(){
    if(!workspace)return;
    const input=window.prompt('Tên tệp mới (cùng thư mục)',name.current.replace(/\.drawio$/i,'')+'-copy.drawio');
    if(input===null)return;
    try{requestWorkspaceSave('create',siblingPath(workspace.path,input));}catch(e){setError(e.message);}
  }
  function exportImage(format,copy=false,mode=null,path=null){
    if(!ready.current||loading.current||pending.current){setError('Editor chưa sẵn sàng hoặc đang xử lý');return;}
    if(!requestExport({format,currentPage:true,asText:format==='svg'},{epoch:docEpoch.current,name:name.current,mode:mode||(copy?'copyImage':'image'),path,format}))return;
    setStatus('Đang xuất '+format.toUpperCase()+'…');
  }
  function exportWorkspaceImage(format){
    if(!workspace||readOnlyRef.current||saving.current)return;
    const input=window.prompt('Tên ảnh '+format.toUpperCase()+' mới (cùng thư mục)',safeName(name.current).replace(/\.drawio$/i,'.'+format));
    if(input===null)return;
    try{exportImage(format,false,'workspaceImage',imageSiblingPath(workspace.path,input,format));}catch(e){setError(e.message);}
  }
  function exportAllPdf(toWorkspace=false){
    if(!ready.current||loading.current||pending.current||saving.current)return;
    let path=null;
    if(toWorkspace){
      if(!workspace||readOnlyRef.current)return;
      const input=window.prompt('Tên PDF mới (cùng thư mục)',safeName(name.current).replace(/\.drawio$/i,'-all.pdf'));
      if(input===null)return;
      try{path=imageSiblingPath(workspace.path,input,'pdf');}catch(e){setError(e.message);return;}
    }
    if(requestExport({format:'xml'},{epoch:docEpoch.current,name:name.current,mode:'pdfStart',path}))setStatus('Đang lấy danh sách trang…');
  }
  function pdfNext(job){
    if(!active.current||docEpoch.current!==job.epoch||xml.current!==job.snapshot){setError('Sơ đồ đã thay đổi; xuất PDF lại để bảo đảm đồng nhất');return;}
    if(job.pages.length===job.ids.length){
      try{
        if(job.path){
          if(!workspace||readOnlyRef.current||saving.current)return;
          const bytes=job.pages.reduce((sum,p)=>sum+p.jpeg.length,0);
          if(bytes>LIMIT)throw Error('PDF workspace vượt giới hạn 8 MiB');
          const payload=JSON.stringify(job.pages.map(({jpeg,width,height})=>{let str='';for(let i=0;i<jpeg.length;i+=8192)str+=String.fromCharCode(...jpeg.subarray(i,i+8192));return {jpeg:btoa(str),width,height};}));
          saving.current=true;
          workspaceRequest(workspace.scope,job.path,'exportPdf',payload,undefined,undefined,workspace.workspaceToken,service).then(result=>{if(active.current)setStatus('Đã xuất PDF vào workspace: '+result.path);}).catch(e=>{if(active.current)setError(e.message);}).finally(()=>{saving.current=false;});
        }else{downloadBlob(new Blob([pdfFromPages(job.pages)],{type:'application/pdf'}),safeName(job.name).replace(/\.drawio$/i,'-all.pdf'));setStatus('Đã yêu cầu tải PDF '+job.pages.length+' trang');}
      }catch(e){setError(e.message);}return;
    }
    const pageId=job.ids[job.pages.length];
    if(requestExport({format:'png',currentPage:false,...(pageId?{pageId}:{})},{epoch:job.epoch,name:job.name,mode:'pdfPage',format:'png',job}))setStatus('Đang xuất PDF '+(job.pages.length+1)+'/'+job.ids.length+'…');
  }
  function chooseTemplate(){
    if(!ready.current||readOnlyRef.current||loading.current||pending.current||saving.current)return;
    const id=Array.from(crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,'0')).join('');
    templateRequest.current={id,epoch:docEpoch.current,prior:xml.current};
    if(!send({action:'template',templatesOnly:true,noExitOnCancel:true,callback:true,dshRequestId:id}))templateRequest.current=null;
  }
  function saveDownload(){
    if(loading.current||pending.current){setStatus('Editor đang xử lý…');return;}
    if(ready.current){
      if(requestExport({format:'xml'},{epoch:docEpoch.current,name:name.current,mode:'download'})){setStatus('Đang lấy XML mới nhất…');return;}
    }
    if(validXml(xml.current)){
      downloadXml(xml.current,name.current);if(!workspace){modified.current=false;setDirty(false);}
      setStatus('Đã yêu cầu tải xuống (chưa lưu workspace)');
    }
  }
  function invalidate(){
    templateRequest.current=null;previewRequest.current=null;clearTimeout(previewTimer.current);life.current.invalid=true;ready.current=false;loading.current=false;clearPending();
    if(port.current){port.current.close();port.current=null;}
  }
  function onFrameLoad(){
    const l=life.current;
    if(l.loaded){invalidate();setError('Editor đã điều hướng. Kết nối cũ bị vô hiệu hóa. Hãy thử lại.');setStatus('Đã ngắt kết nối');}
    else {l.loaded=true;startRef.current?.();}
  }
  React.useEffect(()=>{
    const abort=new AbortController();
    life.current={loaded:false,accepted:false,seenInit:false,invalid:false};
    ready.current=false;loading.current=false;pending.current=false;
    sessionRef.current=null;setSession(null);setError('');setStatus('Đang mở editor nội bộ…');
    let alive=true;
    function start(){
      const l=life.current;
      if(!l.invalid&&l.loaded&&l.accepted&&l.seenInit&&port.current&&!ready.current){
        ready.current=true;loadEditor();setStatus('Đang nạp sơ đồ…');
      }
    }
    startRef.current=start;
    const onMessage=async event=>{
      const win=frame.current&&frame.current.contentWindow,current=sessionRef.current,l=life.current;
      if(!alive||!current||!win||l.invalid||event.source!==win||event.origin!==ORIGIN)return;
      const handshake=acceptLocalHandshake(event,win,current.nonce);
      if(handshake){
        if(l.accepted){handshake.close();return;}
        l.accepted=true;styleProtocolRef.current=event.data.styleProtocol===2?2:0;setRuntimeCompatible(styleProtocolRef.current===2);port.current=handshake;start();return;
      }
      const diagnostic=event.data;
      if(!ready.current&&diagnostic?.kind==='dsh-drawio:startup-error'&&diagnostic.nonce===current.nonce){
        const assets=['shapes-14-6-5.min.js','stencils.min.js','extensions.min.js','bootstrap.js','main.js','app.min.js','PreConfig.js','PostConfig.js'];
        if(diagnostic.code==='bootstrap'||(diagnostic.code==='script'&&assets.includes(diagnostic.asset))){
          invalidate();clearTimeout(timer);
          setError(diagnostic.code==='script'?'Editor không tải được '+diagnostic.asset+'. Nhấn Thử lại.':'Draw.io gặp lỗi khởi tạo JavaScript trên trình duyệt này. Nhấn Thử lại.');
          setStatus('Editor nội bộ chưa sẵn sàng');return;
        }
      }
      const data=parseEvent(event,win);
      if(!data)return;
      if(data.event==='init'){l.seenInit=true;start();return;}
      if(!l.accepted||!port.current||!ready.current)return;
      if(data.event==='load'){
        loading.current=false;
        if(!data.error)rememberView(key,data);
        if(data.error){setError('Editor không tải được XML.');return;}
        setStatus('Editor nội bộ sẵn sàng');setPreviewRevision(v=>v+1);if(rasterPreview){const pageId=diagramPageIds(xml.current)[initialPage];requestExport({format:'png',currentPage:true,...(pageId?{pageId}:{})},{epoch:docEpoch.current,name:name.current,mode:'rasterPreview',format:'png'});return;}if(!readOnlyRef.current&&newStyleRef.current!==null){const style=newStyleRef.current||null;newStyleRef.current=null;styleCommand('default',style,'page');}return;
      }
      if(loading.current)return;
      if(data.event==='dsh-style'){
        if(data.nonce===current.nonce&&previewRequest.current?.id===data.id&&previewRequest.current.epoch===docEpoch.current){
          const request=previewRequest.current;previewRequest.current=null;clearTimeout(previewTimer.current);setPreviewBusy(false);
          if(data.styleProtocol!==2||!data.stats||!['nodes','edges','skipped','unchanged'].every(k=>Number.isSafeInteger(data.stats[k])&&data.stats[k]>=0)){setPreviewError('Engine Style không đúng phiên bản hoặc thiếu thống kê. Khởi động lại DSH.');return;}
          if(data.error||!Number.isSafeInteger(data.count)||!validXml(data.before)||!validXml(data.after)){setPreviewError('Không thể tạo preview cho phạm vi này');return;}
          setStyleResult({kind:'preview',id:data.id,before:data.before,after:data.after,page:data.page||0,count:data.count,stats:data.stats,presetName:request.presetName});return;
        }
        const request=pending.current;
        if(data.nonce!==current.nonce||request?.mode!=='style'||request.id!==data.id||request.epoch!==docEpoch.current)return;
        clearPending();
        if(data.styleProtocol!==2||data.error||!Number.isSafeInteger(data.count)||data.count<0){setError('Không thực hiện được thao tác Style Studio. Kiểm tra quyền chỉnh sửa, phạm vi và vùng chọn.');return;}
        // The pinned editor's existing model CHANGE listener publishes autosave XML.
        if(request.kind==='preview')return;
        if(request.kind==='extract'){try{setStyleResult({kind:'extract',style:checkedStyle(data.style)});setStatus('Đã trích xuất style');}catch(e){setError(e.message);}return;}
        if(request.kind==='default'){setStatus('Editor nội bộ sẵn sàng · Đã cập nhật style node mới');return;}
        if(request.kind==='document'){if(request.prior!==xml.current||!validXml(data.before)||!validXml(data.after)){setError('Sơ đồ đã thay đổi hoặc snapshot không hợp lệ; hãy thử lại');return;}if(!data.count){setStatus('Không có ô phù hợp');return;}const backup={before:data.before,after:data.after};styleBackupRef.current=backup;setStyleBackup(backup);docEpoch.current++;updateXml(data.after,true);loadEditor();return;}
        if(data.count){modified.current=true;setDirty(true);setStatus(request.kind==='layout'?'Đã căn lưới · Có thể Undo':'Đã áp dụng style cho '+data.count+' ô · Có thể hoàn tác bằng Undo');}
        else setStatus('Không có ô phù hợp để áp dụng style');
        return;
      }
      if(data.event==='dsh-view'){if(data.nonce===current.nonce){rememberView(key,data);if(previewPage.current!==data.currentPage){previewPage.current=data.currentPage;previewRequest.current=null;setStyleResult(null);setPreviewRevision(v=>v+1);}}return;}
      if(data.event==='dsh-selection'){if(data.nonce===current.nonce){previewRequest.current=null;clearTimeout(previewTimer.current);setPreviewBusy(false);setStyleResult(v=>v?.kind==='preview'?null:v);setPreviewRevision(v=>v+1);}return;}
      if(data.event==='fit'){rememberView(key,data);return;}
      if(data.event==='template'){
        const request=templateRequest.current;
        if(!request||data.message?.dshRequestId!==request.id)return;
        templateRequest.current=null;
        if(readOnlyRef.current||request.epoch!==docEpoch.current||request.prior!==xml.current||saving.current||pending.current||!validXml(data.xml)){setError('Mẫu không hợp lệ hoặc sơ đồ đã thay đổi');return;}
        if(window.confirm('Nạp mẫu Draw.io vào bản nháp hiện tại?')){docEpoch.current++;updateXml(data.xml,true);loadEditor();setDocuments(false);setStatus('Đã nạp mẫu Draw.io');}return;
      }
      if(data.event==='zoom'){rememberView(key,data);return;}
      if(data.event==='autosave'){
        if(readOnlyRef.current)return;
        if(typeof data.xml==='string'&&data.xml!==xml.current&&updateXml(data.xml,true)){
          rememberView(key,data);
          setStatus(workspace?'Có thay đổi chưa lưu':'Có thay đổi chưa tải về');
          if(workspace&&autoRef.current){clearTimeout(autoTimer.current);autoTimer.current=setTimeout(()=>{if(autoRef.current&&modified.current)saveRef.current?.();},1800);}
        }
        return;
      }
      if(data.event==='export'&&['png','svg'].includes(data.format)){
        const request=pending.current;
        if(!request||request.epoch!==docEpoch.current||request.id!==data.message?.dshRequestId||request.format!==data.format||!['image','copyImage','workspaceImage','thumbnail','pdf','pdfPage','rasterPreview'].includes(request.mode))return;
        const addMargin=data.format==='png'&&['image','copyImage','workspaceImage','thumbnail'].includes(request.mode);
        if(addMargin)clearTimeout(exportTimer.current);else clearPending();
        rememberView(key,data);
        try{
          let blob=imageBlob(data.format,data.data),exportData=data.data;
          if(addMargin){
            blob=await pngWithMargin(blob);
            if(request.mode==='workspaceImage')exportData=await pngDataUrl(blob);
            if(!active.current||request.epoch!==docEpoch.current||pending.current?.id!==request.id){if(pending.current?.id===request.id)clearPending();return;}
            clearPending();
          }
          if(request.mode==='rasterPreview'){onRaster?.(blob);return;}
          if(request.mode==='pdfPage'){
            const job=request.job;pngToJpeg(blob).then(image=>{if(!active.current)return;if(pending.current||loading.current||saving.current){setError('Có thao tác khác trong lúc xuất PDF; hãy thử lại');return;}job.pages.push(image);if(job.pages.reduce((sum,p)=>sum+p.jpeg.length,0)>32*1024*1024)throw Error('PDF vượt giới hạn 32 MiB ảnh');pdfNext(job);}).catch(e=>{if(active.current)setError(e.message);});
          }else if(request.mode==='pdf'){
            setStatus('Đang tạo PDF A4…');
            pngToPdf(blob).then(pdf=>{if(active.current){downloadBlob(pdf,safeName(request.name).replace(/\.drawio$/i,'.pdf'));setStatus('Đã yêu cầu tải PDF A4');}}).catch(e=>{if(active.current)setError(e.message);});
          }else if(request.mode==='thumbnail'){
            if(thumbnailUrl.current)URL.revokeObjectURL(thumbnailUrl.current);
            thumbnailUrl.current=URL.createObjectURL(blob);setThumbnail(thumbnailUrl.current);setStatus('Đã tạo ảnh xem trước trang hiện tại');
          }else if(request.mode==='workspaceImage'){
            if(!workspace||saving.current||readOnlyRef.current)return;
            saving.current=true;
            workspaceRequest(workspace.scope,request.path,data.format==='svg'?'exportSvg':'exportPng',exportData,undefined,undefined,workspace.workspaceToken,service)
              .then(result=>{if(active.current)setStatus('Đã xuất '+data.format.toUpperCase()+' vào workspace: '+result.path);})
              .catch(e=>{if(active.current)setError(e.message);})
              .finally(()=>{saving.current=false;});
          }else if(request.mode==='copyImage'){
            if(!navigator.clipboard?.write||typeof ClipboardItem==='undefined')throw Error('Trình duyệt không hỗ trợ sao chép ảnh; hãy tải PNG');
            navigator.clipboard.write([new ClipboardItem({'image/png':blob})]).then(()=>setStatus('Đã sao chép PNG')).catch(()=>setError('Không sao chép được ảnh; hãy tải PNG'));
          }else{
            downloadBlob(blob,safeName(request.name).replace(/\.drawio$/i,'.'+data.format));
            setStatus('Đã yêu cầu tải '+data.format.toUpperCase());
          }
        }catch(e){if(addMargin&&pending.current?.id===request.id)clearPending();setError(e.message);}
        return;
      }
      if(data.event==='export'&&data.format==='xml'){
        const request=pending.current;
        if(!request||request.epoch!==docEpoch.current||request.format||request.id!==data.message?.dshRequestId)return;
        clearPending();
        if(typeof data.xml==='string'&&updateXml(data.xml,false)){
          if(request.mode==='pdfStart'){
            try{pdfNext({epoch:request.epoch,name:request.name,path:request.path,snapshot:data.xml,ids:diagramPageIds(data.xml),pages:[]});}catch(e){setError(e.message);}return;
          }
          if(workspace&&request.mode!=='download'){void persist(data.xml,request.mode,request.path);return;}
          downloadXml(data.xml,request.name);setStatus(workspace?'Đã tải bản sao; tệp gốc không đổi':'Đã yêu cầu tải xuống (chưa lưu workspace)');
        }else setError('Không nhận được XML hợp lệ từ editor.');
        return;
      }
      if(data.event==='save'){
        if(readOnlyRef.current)return;
        if(typeof data.xml==='string'&&updateXml(data.xml,false)){
          if(workspace){if(!saving.current)void persist(data.xml,'save',workspace.path);return;}
          downloadXml(data.xml,name.current);setStatus('Đã yêu cầu tải xuống (chưa lưu workspace)');
        }else setError('Không nhận được XML hợp lệ từ editor.');
      }
    };
    window.addEventListener('message',onMessage);
    const timer=setTimeout(()=>{
      if(alive&&!ready.current){
        invalidate();setError('Editor chưa khởi tạo được. Kiểm tra phiên bản DSH và tài nguyên đã tải.');setStatus('Không kết nối');
      }
    },90000);
    (async()=>{
      try{
        const response=await fetch(hostUrl(service,URL_EDITOR+'?origin='+encodeURIComponent(window.location.origin)),{
          credentials:'same-origin',cache:'no-store',signal:abort.signal
        });
        if(!response.ok)throw Error(response.status===503?'Chưa có bản Draw.io nội bộ. Trong thư mục plugin, chạy npm run editor:fetch rồi thử lại.':'DSH chưa cấp được phiên editor ('+response.status+').');
        const data=await response.json();
        const nonce=Array.from(crypto.getRandomValues(new Uint8Array(24)),n=>n.toString(16).padStart(2,'0')).join('');
        const p=prefsRef.current,theme=p.theme==='auto'?hostTheme():p.theme;editorThemeRef.current=theme;const src=hostUrl(service,localUrl(data.prefix,nonce))+'&lang='+p.lang+'&dark='+(theme==='dark'?'1':'0')+(p.compact?'&format=0':'')+(viewState(key)?'&page='+viewState(key).page:previewOnly?'&page='+initialPage:'');
        if(!alive||life.current.invalid)return;
        const current={nonce,src};sessionRef.current=current;setSession(current);
      }catch(e){
        if(!alive||abort.signal.aborted)return;
        clearTimeout(timer);setError(String(e&&e.message||e));setStatus('Editor nội bộ chưa sẵn sàng');
      }
    })();
    return ()=>{
      alive=false;startRef.current=null;abort.abort();clearTimeout(timer);window.removeEventListener('message',onMessage);
      invalidate();sessionRef.current=null;
    };
  },[attempt]);
  // Do not reload a dirty editor merely because the surrounding theme changed.
  React.useEffect(()=>{
    if(prefs.theme==='auto'&&editorThemeRef.current&&editorThemeRef.current!==effectiveTheme&&ready.current&&!loading.current&&!pending.current&&!saving.current&&!modified.current){editorThemeRef.current=effectiveTheme;setAttempt(v=>v+1);}
  },[effectiveTheme,prefs.theme,dirty,saveState,status]);
  React.useEffect(()=>{
    const onLeave=event=>{if(modified.current){event.preventDefault();event.returnValue='';}};
    window.addEventListener('beforeunload',onLeave);
    return()=>window.removeEventListener('beforeunload',onLeave);
  },[]);
  React.useEffect(()=>{
    active.current=true;
    if(workspace){
      rememberRecent(workspace.scope,workspace.path);
      const item=getDraft(key,sessionStore());
      if(item&&item.xml!==initialXml){
        if(item.version===base.current){
          if(window.confirm('Có bản nháp chưa lưu. Khôi phục?')){updateXml(item.xml,true);loadEditor();}
        }else{
          recoveryRef.current=item;
          setError('Có bản nháp từ phiên bản cũ. Hãy tải bản nháp để tránh ghi đè nội dung mới.');
        }
      }
    }
    return()=>{active.current=false;clearTimeout(autoTimer.current);};
  },[]);
  React.useEffect(()=>{
    function keydown(e){
      if(!rootEl.current?.contains(e.target))return;
      if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='s'){
        e.preventDefault();if(workspace)saveRef.current?.();else saveDownload();
      }
      if(e.key==='Escape'){setExpanded(false);setCompareOpen(false);}
    }
    window.addEventListener('keydown',keydown);
    return()=>window.removeEventListener('keydown',keydown);
  },[]);
  React.useEffect(()=>{
    if(!expanded)return;
    const old=document.body.style.overflow;document.body.style.overflow='hidden';
    return()=>{document.body.style.overflow=old;};
  },[expanded]);
  React.useEffect(()=>{onToolbarState?.({modes:false,mode:'edit',dirty,editable:!!workspace&&!readOnly,saveState});},[dirty,saveState,readOnly]);
  React.useEffect(()=>{if(!workspace)return;onToolbarControls?.({setMode(){},save(){saveRef.current?.();}});return()=>onToolbarControls?.(null);},[]);
  React.useEffect(()=>{if(rasterPreview&&error)onRasterError?.(error);},[error]);
  return h('section',{ref:rootEl,className:'dsh-drawio-shell',style:{display:'flex',flexDirection:'column',width:'100%',height:'100%',minWidth:0,minHeight:0,background:effectiveTheme==='dark'?'#181b20':'#fff',color:effectiveTheme==='dark'?'#e8edf4':'#17212c',colorScheme:effectiveTheme,fontFamily:'system-ui,sans-serif',...(expanded?{position:'fixed',inset:0,width:'100vw',height:'100dvh',zIndex:2147483000}: {})}},
    h('style',null,` .dsh-drawio-shell{container-type:inline-size}.dsh-drawio-toolbar>button,.dsh-style-compare-bar>button{min-height:30px!important;padding:4px 7px!important;border-radius:4px!important;font-size:12px!important;flex-shrink:0;white-space:nowrap}.dsh-drawio-toolbar>*{flex-shrink:0}.dsh-style-compare-bar{flex-wrap:nowrap!important;overflow-x:auto;white-space:nowrap;padding:4px!important;gap:4px!important}.dsh-compare-segments{display:flex;flex:none;border:1px solid #aeb8c5;border-radius:4px;overflow:hidden}.dsh-compare-segments button{min-height:28px;padding:3px 7px;font:500 12px system-ui;border:0;background:#fff;color:#334155;white-space:nowrap}.dsh-compare-segments button+button{border-left:1px solid #aeb8c5}.dsh-compare-segments button[aria-pressed=true]{background:#dae8fc;color:#173b66;font-weight:600}.dsh-zoom-value{font-size:11px;flex:none}.dsh-compare-wide>.dsh-style-inspector{display:none}.dsh-style-presets button svg{height:38px!important}.dsh-style-presets button{padding:3px!important;gap:2px!important}.dsh-style-header,.dsh-style-tabs{padding:5px!important}.dsh-style-footer{padding:5px!important;gap:4px!important}.dsh-style-actions button{min-height:34px!important;padding:4px 6px!important}.dsh-style-compare-bar::-webkit-scrollbar,.dsh-drawio-toolbar::-webkit-scrollbar{height:4px}@container(max-width:1050px){.dsh-toolbar-name{display:none}}@media(pointer:coarse){.dsh-drawio-toolbar>button,.dsh-style-compare-bar>button,.dsh-compare-segments button{min-height:40px!important}}.dsh-style-workspace{display:flex;flex:1;min-height:0;min-width:0;position:relative;overflow:hidden}.dsh-style-canvas{position:relative;display:flex;flex:1;min-width:0;min-height:0;flex-direction:column}.dsh-style-inspector{width:308px;max-width:42%;flex:none;min-height:0;display:flex;flex-direction:column;gap:0;border-left:1px solid #aeb8c5;box-sizing:border-box;background:Canvas;color:CanvasText;font-size:12px;z-index:6}.dsh-style-header,.dsh-style-tabs,.dsh-style-compare-bar{display:flex;align-items:center;gap:6px;padding:8px;flex-wrap:wrap}.dsh-style-header{justify-content:space-between}.dsh-style-tabs{border-block:1px solid #aeb8c5}.dsh-style-tabs button{flex:1;min-height:34px;border:1px solid #aeb8c5;border-radius:4px;background:Canvas;color:CanvasText}.dsh-style-tabs button[aria-pressed=true]{font-weight:700;outline:1px solid #64748b}.dsh-style-scroll{flex:1;min-height:0;overflow:auto;padding:8px}.dsh-style-presets{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px}.dsh-style-presets button{display:flex;flex-direction:column;gap:4px;min-width:0;align-items:center;overflow:hidden;padding:5px;border:1px solid #aeb8c5;border-radius:5px;background:Canvas;color:CanvasText;font:500 11px system-ui}.dsh-style-presets button[aria-pressed=true]{outline:2px solid #64748b;outline-offset:-2px}.dsh-style-fields,.dsh-style-footer{display:grid;gap:7px;min-width:0}.dsh-style-fields label,.dsh-style-footer label{display:block}.dsh-style-fields input[type=range],.dsh-style-footer select{width:100%;box-sizing:border-box}.dsh-style-colors{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px}.dsh-style-colors label{display:grid;gap:3px}.dsh-style-footer{flex:none;border-top:1px solid #aeb8c5;padding:8px}.dsh-style-actions{display:flex;gap:6px}.dsh-style-actions button{flex:1} .dsh-style-preview-info{display:grid;gap:4px;padding:8px 0}.dsh-style-mini-preview{background:#f8fafc;border:1px solid #cbd5e1;max-height:170px;overflow:auto;position:relative}.dsh-style-compare-bar{flex:none;border-bottom:1px solid #ddd}.dsh-style-compare-bar button{min-height:32px!important}@container(max-width:720px){.dsh-style-inspector{position:absolute;left:0;right:0;bottom:0;width:100%;max-width:none;height:min(58%,420px);min-height:0;border-left:0;border-top:1px solid #aeb8c5;box-shadow:0 -4px 16px #0002}.dsh-style-presets{grid-template-columns:repeat(4,minmax(0,1fr))}.dsh-style-footer{grid-template-columns:repeat(2,minmax(0,1fr))}.dsh-style-actions{grid-column:1/-1}.dsh-style-compare{z-index:7!important}}@container(max-width:480px){.dsh-style-presets{grid-template-columns:repeat(2,minmax(0,1fr))}.dsh-style-header,.dsh-style-tabs{padding:4px}.dsh-style-inspector{height:min(75%,420px)}}@media(max-width:600px){.dsh-drawio-shell>.dsh-drawio-toolbar{flex-wrap:nowrap!important;overflow-x:auto;overscroll-behavior-x:contain}.dsh-drawio-shell>.dsh-drawio-toolbar>*{flex-shrink:0}}`),
    previewOnly?null:h('header',{className:'dsh-drawio-toolbar',style:{display:'flex',flexWrap:'nowrap',gap:4,alignItems:'center',padding:'4px 6px',borderBottom:'1px solid #dbe1e9',flexShrink:0,overflowX:'auto',whiteSpace:'nowrap'}},
      workspaceCopy?null:btn('Mới',newFile),workspaceCopy?null:btn('Mở .drawio',()=>picker.current&&picker.current.click()),workspace&&!readOnly?btn('Lưu',()=>requestWorkspaceSave(),{fontWeight:700}):null,workspace&&!readOnly?btn('Save As',saveAs):null,btn(workspaceCopy?'Tải bản sao':'Tải .drawio',saveDownload),workspace?h('label',{style:{fontSize:12}},h('input',{type:'checkbox',checked:auto,onChange:e=>{autoRef.current=e.target.checked;setAuto(e.target.checked);if(!e.target.checked)clearTimeout(autoTimer.current);}}),' Tự lưu'):null,
      btn(readOnly?'Chỉnh sửa':'Chỉ đọc',toggleReadOnly),btn('Công cụ',()=>setQuick(v=>!v)),btn('Tài liệu',()=>setDocuments(v=>!v)),!readOnly?btn('Style',()=>{setStyleOpen(v=>!v);setCompareOpen(false);setCompareWide(false);}):null,!readOnly?btn('AI',()=>setAiOpen(v=>!v)):null,btn('Xuất',()=>setExportMenu(v=>!v)),btn(expanded?'Thu nhỏ':'Toàn màn hình',()=>setExpanded(v=>!v)),btn('Vừa canvas',()=>{if(ready.current&&!loading.current&&!pending.current)send({action:'fit',border:16,maxScale:1});}),btn('Cài đặt',()=>setSettings(v=>!v)),error?btn('Thử lại',()=>setAttempt(v=>v+1)):null,
      recoveryRef.current?btn('Tải nháp cũ',()=>downloadXml(recoveryRef.current.xml,name.current)):null,
      h('input',{ref:picker,type:'file',onChange:openFile,accept:'.drawio,.xml,application/xml,text/xml',style:{display:'none'}}),
      h('span',{className:'dsh-toolbar-name',title:label,style:{fontSize:11,maxWidth:180,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap',marginLeft:'auto'}},label+(dirty?' • chưa lưu':''))),
    quick&&!previewOnly?h('div',{style:{display:'flex',gap:6,padding:6,overflowX:'auto',flexShrink:0}},...([['zoomIn','Zoom +'],['zoomOut','Zoom −'],...(!readOnly?[['showShapePicker','Thêm hình'],['toggleShapes','Ẩn/hiện Shapes'],['undo','Hoàn tác'],['redo','Làm lại'],['delete','Xóa chọn'],['insertPage','Thêm trang'],['duplicatePage','Nhân bản trang'],['createShape','Tạo shape XML'],['editShape','Sửa shape XML']]:[])]).map(([id,label])=>btn(label,()=>nativeAction(id),{flexShrink:0})),!readOnly?btn('Căn lưới vùng chọn',()=>{if(window.confirm('Căn lại vị trí node cùng nhóm?'))styleCommand('layout',styleSettings(DEFAULT_STYLE_ID),'selected');},{flexShrink:0}):null,btn('Đóng',()=>setQuick(false),{flexShrink:0})):null,
    documents?h('div',{style:{padding:8,display:'grid',gap:6,maxHeight:toolHeight+'vh',overflow:'auto'}},
      h('div',{style:{display:'flex',gap:6,flexWrap:'wrap'}},workspace&&!readOnly?btn('Nạp mẫu workspace',loadTemplate):null,workspace&&!readOnly?btn('Nhân bản / Save As',saveAs):null,!readOnly?btn('Mẫu Draw.io',chooseTemplate):null,btn('Ảnh xem trước (+48px lề)',()=>exportImage('png',false,'thumbnail'))),
      thumbnail?h('img',{src:thumbnail,alt:'Ảnh xem trước trang hiện tại',style:{maxWidth:'100%',maxHeight:160,objectFit:'contain',justifySelf:'start'}}):null,
      !readOnly?h('textarea',{value:paste,onChange:e=>setPaste(e.target.value),rows:3,placeholder:'Dán XML Draw.io từ clipboard',style:{width:'100%',boxSizing:'border-box'}}):null,
      !readOnly?btn('Nhập XML',importClipboard):null,
      (workspace?.scope||scope)&&service?h('div',null,h('strong',null,'Sơ đồ gần đây'),[...recentDiagrams.values()].filter(r=>r.scope.sessionId===(workspace?.scope||scope).sessionId).reverse().map(r=>h('div',{key:r.path},btn(r.path,()=>service.openFile?.(r.scope,r.path))))):null):null,
    aiOpen&&!readOnly?h(AiPanel,{service,scope:workspace?.scope||scope,current:()=>xml.current,apply:next=>{if(loading.current||pending.current||saving.current){setError('Editor đang xử lý');return;}docEpoch.current++;updateXml(next,true);loadEditor();setStatus('Đã áp dụng đề xuất vào bản nháp');},close:()=>setAiOpen(false)}):null,
    exportMenu?h('div',{style:{display:'flex',flexWrap:'wrap',gap:6,padding:6}},btn('PNG (+48px lề)',()=>exportImage('png')),btn('SVG',()=>exportImage('svg')),btn('Copy PNG (+48px lề)',()=>exportImage('png',true)),btn('PDF A4',()=>exportImage('png',false,'pdf')),btn('PDF tất cả trang',()=>exportAllPdf(false)),workspace&&!readOnly?btn('PDF vào workspace',()=>exportAllPdf(true)):null,workspace&&!readOnly?btn('PNG vào workspace (+48px lề)',()=>exportWorkspaceImage('png')):null,workspace&&!readOnly?btn('SVG vào workspace',()=>exportWorkspaceImage('svg')):null,btn('XML',saveDownload)):null,
    settings?h('div',{style:{display:'flex',flexWrap:'wrap',gap:8,padding:8,alignItems:'center',fontSize:13}},
      h('label',null,'Chiều cao bảng công cụ ',h('input',{type:'range',min:20,max:65,step:5,value:toolHeight,onChange:e=>{const n=Number(e.target.value);setToolHeight(n);try{localStorage.setItem('dsh-drawio:tool-height',String(n));}catch{}}}),' '+toolHeight+'%'),
      h('label',null,'Language ',h('select',{value:prefs.lang,onChange:e=>changePrefs({...prefs,lang:e.target.value})},h('option',{value:'vi'},'Tiếng Việt'),h('option',{value:'en'},'English'))),
      h('label',null,'Theme ',h('select',{value:prefs.theme,onChange:e=>changePrefs({...prefs,theme:e.target.value})},h('option',{value:'auto'},'Theo DSH'),h('option',{value:'light'},'Light'),h('option',{value:'dark'},'Dark'))),
      h('label',null,h('input',{type:'checkbox',checked:prefs.compact,onChange:e=>changePrefs({...prefs,compact:e.target.checked})}),' Ẩn format inspector'),
      workspace?h('label',null,h('input',{type:'checkbox',checked:persistDraft,onChange:e=>{const on=e.target.checked;draftPersistRef.current=on;setPersistDraft(on);if(on&&modified.current)keepDraft(xml.current);if(!on)try{sessionStore()?.removeItem(key);}catch{}}}),' Giữ nháp qua reload (trong tab trình duyệt)'):null):null,
    workspaceCopy&&!workspace?h('div',{role:'note',style:{padding:'5px 8px',fontSize:12,background:'#f2f5f9',color:'#34445a'}},'Bản chỉnh sửa tạm thời · Tệp workspace gốc không bị thay đổi. Tải bản sao trước khi đóng tab.'):null,
    error?h('div',{role:'alert',style:{padding:8,background:'#fff0f0',color:'#a31313'}},error):null,
    h('div',{className:'dsh-style-workspace'+(compareOpen&&compareWide?' dsh-compare-wide':'')},h('div',{className:'dsh-style-canvas'},session?h('iframe',{key:session.nonce,ref:frame,src:session.src,title:'Draw.io nội bộ',sandbox:'allow-scripts',referrerPolicy:'no-referrer',onLoad:onFrameLoad,
      style:{display:'block',flex:'1 1 auto',width:'100%',minHeight:0,minWidth:0,border:0}})
      :h('div',{role:'status',style:{flex:1,display:'grid',placeItems:'center',padding:12}},error?'Editor nội bộ chưa sẵn sàng':status),compareOpen&&styleOpen&&!readOnly?h(StyleCompare,{result:styleResult?.kind==='preview'?styleResult:null,service,error:previewError,busy:previewBusy,wide:compareWide,toggleWide:()=>setCompareWide(v=>!v),close:()=>{setCompareOpen(false);setCompareWide(false);}}):null),styleOpen&&!readOnly?h(StylePanel,{apply:applyStyle,command:styleCommand,result:styleResult,restore:restoreStyleDocument,canRestore:!!styleBackup,service,revision:previewRevision,previewError,previewBusy,compareOpen,runtimeCompatible,showCompare:()=>{setCompareOpen(true);setCompareWide(false);},close:()=>{setStyleOpen(false);setCompareOpen(false);}}):null),
    h('footer',{role:'status',style:{borderTop:'1px solid #dbe1e9',flexShrink:0,fontSize:11,padding:'5px 8px',color:'#5b6574'}},status+' · Draw.io nội bộ · '+(workspace?'Workspace':'Lưu bằng tải tệp')));
}
function workspaceFileKind(path) {
  return typeof path==='string' && /\.drawio(?:\.xml)?$/i.test(path);
}
function workspaceInput(props) {
  if(!workspaceFileKind(props.path))return {error:'Định dạng tệp không được hỗ trợ.'};
  if((typeof props.size==='number'&&props.size>LIMIT)||(typeof props.largeFile?.size==='number'&&props.largeFile.size>LIMIT))return {error:'Tệp vượt giới hạn Draw.io 8 MiB.'};
  if(props.largeFile)return {error:'Better Sidebar chưa cấp toàn bộ XML (giới hạn dòng hoặc kích thước văn bản).'};
  if(!validXml(props.content))return {error:'Không nhận được XML Draw.io hợp lệ từ workspace. Tệp gốc không bị thay đổi.'};
  return {xml:props.content,name:safeName(props.title||props.path)};
}
function WorkspaceDocument({props,service}){
  const [doc,setDoc]=React.useState(null),[failure,setFailure]=React.useState(''),[copy,setCopy]=React.useState(null),[copyError,setCopyError]=React.useState(''),[attempt,setAttempt]=React.useState(0);
  React.useEffect(()=>{
    const controller=new AbortController();
    setFailure('');setCopyError('');setCopy(null);
    (async()=>{
      try{
        const data=await workspaceRequest(props.scope,props.path,'read',undefined,undefined,controller.signal,undefined,service);
        if(controller.signal.aborted)return;
        if(!validXml(data.xml)||typeof data.workspaceToken!=='string'||!data.workspaceToken)throw Error('XML hoặc phiên bản workspace không hợp lệ');
        setDoc(data);
      }catch(e){
        if(controller.signal.aborted)return;
        const hint=[404,405].includes(e.status)?' · Kiểm tra DSH Host đã nạp plugin và route workspace sau restart.':'';
        setFailure(String(e.message||e)+hint);
        if([401,403].includes(e.status)){setCopyError('Host từ chối quyền truy cập.');return;}
        const input=workspaceInput(props);
        if(!input.error){setCopy(input);return;}
        try{
          const raw=await readRawDiagram(service,props,controller.signal);
          if(!controller.signal.aborted)setCopy(raw);
        }catch(err){if(!controller.signal.aborted)setCopyError(String(err.message||err));}
      }
    })();
    return()=>controller.abort();
  },[attempt]);
  if(doc)return h(Page,{initialXml:doc.xml,initialName:safeName(props.title||props.path),workspaceCopy:true,
    workspace:{scope:props.scope,path:doc.path,version:doc.version,workspaceToken:doc.workspaceToken,open:path=>service.openFile?.(props.scope,path)},
    onToolbarState:props.onToolbarState,onToolbarControls:props.onToolbarControls,service,scope:props.scope});
  if(failure){
    return h('div',{style:{display:'flex',flexDirection:'column',height:'100%',minHeight:0}},h('div',{role:'alert',style:{padding:8}},failure+' · Chỉ chỉnh sửa bản sao; không lưu đè workspace.'),
      copy?h(Page,{initialXml:copy.xml,initialName:copy.name,workspaceCopy:true,service,scope:props.scope}):copyError?h('div',{role:'alert'},copyError,btn('Thử đọc lại',()=>setAttempt(v=>v+1))):h('div',{role:'status'},'Đang đọc XML đầy đủ qua Better Sidebar…'));
  }
  return h('div',{role:'status',style:{padding:12}},'Đang đọc tệp workspace…');
}
function WorkspaceViewer(props,service){
  if(!workspaceFileKind(props.path))return h('div',{role:'alert'},'Định dạng không được hỗ trợ');
  return h(WorkspaceDocument,{key:JSON.stringify([props.scope?.sessionId,props.scope?.cwd,props.path]),props,service});
}
function registerWorkbench(service) {
  const disposers=[];
  try {
    disposers.push(service.registerTab({ id: 'dsh-drawio:studio', title: 'Drawio Studio', description: 'Create and edit Draw.io diagrams', icon: Icon, order: 73, component: props=>h(Page,{service,scope:props?.scope}) }));
    if(typeof service.registerFileViewer==='function') {
      disposers.push(service.registerFileViewer({id:'dsh-drawio:workspace',title:'Drawio Studio',exts:['drawio'],priority:90,fetchStrategy:'fsRead',detect:(path)=>workspaceFileKind(path),component:props=>WorkspaceViewer(props,service)}));
    }
    if(typeof service.registerFileAction==='function'&&typeof service.openFile==='function'){
      disposers.push(service.registerFileAction({id:'dsh-drawio:create',label:'Tạo sơ đồ Draw.io',dirs:true,when:row=>row.isDir&&!!row.sessionId,
        run:async row=>{
          const input=window.prompt('Tên sơ đồ mới','diagram.drawio');if(input===null)return;
          const path=newDiagramPath(row.path,input),scope={sessionId:row.sessionId};
          const result=await workspaceRequest(scope,path,'create',blank(),undefined,undefined,undefined,service);
          service.openFile(scope,result.path);
        }}));
    }
  } catch(error) {
    for(const off of disposers.reverse())off();
    throw error;
  }
  return ()=>{for(const off of disposers.splice(0).reverse())off();};
}
function apply(ctx) {
  ctx.effect(() => {
    const seat = ctx.inject(['betterSidebar'], child => {
      const dispose = registerWorkbench(child.betterSidebar);
      console.info('[dsh-drawio] Better Sidebar studio registered');
      return dispose;
    });
    return () => { void seat.dispose(); };
  }, 'dsh-drawio: workbench integration');
  console.info('[dsh-drawio] client apply');
  ctx.slots.inject('main', function* () {
    console.info('[dsh-drawio] registering main panel');
    yield ctx.slots.register({ name: 'main', key: PANEL_ID }, Page);
  });
  ctx.slots.inject('sidebar.panellist', function* () {
    console.info('[dsh-drawio] registering sidebar panel');
    yield ctx.slots.register({ name: 'sidebar.panellist', id: PANEL_ID, order: 12, label: 'Drawio' }, Icon);
  });
}
exports.name = 'dsh-drawio';
exports.inject = ['slots'];
exports.apply = apply;
exports.PANEL_ID = PANEL_ID;
exports.__test = { DEFAULT_STYLE_ID, isNewBlank, aiStyleGuidance, checkedStyle, readLibrary, storedStyle, STYLE_PRESETS, styleSettings, readStylePrefs, ORIGIN, URL_EDITOR, LIMIT, PNG_EXPORT_MARGIN, pngWithMargin, blank, validXml, safeName, parseEvent, registerWorkbench, localUrl, acceptLocalHandshake, workspaceFileKind, workspaceInput, newDiagramPath, siblingPath, pngSiblingPath, pdfFromJpeg, pdfFromPages, imageSiblingPath, validView, hostUrl, readRawDiagram, workspaceRequest, draftKey, getDraft, setDraft, rememberRecent };

    return module.exports;
  }
});

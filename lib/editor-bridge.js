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
  return prefix+'/index.html?embed=1&proto=json&spin=1&libraries=1&saveAndExit=0&noExitBtn=1&suppressNewWindows=1&local=1&offline=1&stealth=1&dshBridge='+nonce;
}
function bootstrap() {
  const u=new URL(location.href),nonce=u.searchParams.get('dshBridge');
  if (!/^[A-Za-z0-9_-]{32,128}$/.test(nonce||'') || window.parent===window) return;
  const channel=new MessageChannel(),parentOrigin=u.origin,limit=8*1024*1024;
  channel.port1.onmessage=e=>{
    if(typeof e.data!=='string'||e.data.length>limit+8192)return;
    let action;
    try{action=JSON.parse(e.data);}catch{return;}
    if(!action||typeof action!=='object'||!['load','export','status','fit','template'].includes(action.action))return;
    if(action.action==='load'&&(typeof action.xml!=='string'||action.xml.length>limit||/<\s*!\s*(?:DOCTYPE|ENTITY)\b/i.test(action.xml)))return;
    if(action.action==='export'&&!['xml','png','svg'].includes(action.format))return;
    if(action.action==='fit'&&(!Number.isFinite(action.border)||action.border<0||action.border>64))return;
    if(action.action==='template'&&(action.templatesOnly!==true||action.noExitOnCancel!==true||action.callback!==true||action.enableRecent||action.enableSearchDocs||action.enableCustomTemp||typeof action.dshRequestId!=='string'||!/^[a-f0-9]{32}$/.test(action.dshRequestId)))return;
    // Feed only the documented upstream embed handler. The source/origin values
    // refer to the real embedding parent; the isolated frame cannot access its DOM.
    window.dispatchEvent(new MessageEvent('message',{data:e.data,origin:parentOrigin,source:window.parent}));
  };
  window.addEventListener('pagehide',()=>channel.port1.close(),{once:true});
  window.addEventListener('load',()=>setTimeout(()=>{
    window.parent.postMessage({kind:'dsh-drawio:local-bridge-v1',nonce},parentOrigin,[channel.port2]);
  },0),{once:true});
}
export function injectLocalBridge(indexHtml) {
  const marker='<script src="js/bootstrap.js"></script>';
  if(typeof indexHtml!=='string'||indexHtml.split(marker).length!==2)throw Error('Pinned index bootstrap marker changed');
  return indexHtml.replace(marker,'<!-- DSH Drawio: local transport adapter -->\n<script>('+bootstrap.toString()+')();</script>\n'+marker);
}

import { posix,win32 } from 'node:path';
import { createHash } from 'node:crypto';
import { pdfFromWorkspacePayload } from './pdf.js';
export const WORKSPACE_ROUTE='/dsh-drawio/workspace';
const LIMIT=8*1024*1024, BODY_LIMIT=LIMIT*6+16384;
const fail=(status,message)=>Object.assign(Error(message),{status});
const versionOk=v=>typeof v==='string'&&v.length>0&&v.length<=4096;
export function diagramXml(text,profile='diagram'){
  if(typeof text!=='string'||Buffer.byteLength(text,'utf8')>LIMIT||/<\s*!\s*(?:DOCTYPE|ENTITY)\b/i.test(text)||/[\x00-\x08\x0b\x0c\x0e-\x1f\uFFFE\uFFFF]/.test(text))return false;
  // Deliberately restricted XML profile: ASCII element/attribute names used by
  // Draw.io, quoted values, predefined/numeric entities, comments and CDATA.
  // Never expand entities or parse compressed diagram payloads here.
  const s=text.replace(/^\uFEFF/,'').trimStart().replace(/^<\?xml\s[^?]*\?>\s*/i,'');
  const token=/<(?:!--[\s\S]*?-->|!\[CDATA\[[\s\S]*?\]\]>|\/?[A-Za-z_][A-Za-z0-9_.:-]*(?:[^<>"']|"[^"<]*"|'[^'<]*')*>)|[^<]+/gy;
  const open=/^<([A-Za-z_][A-Za-z0-9_.:-]*)/,close=/^<\/([A-Za-z_][A-Za-z0-9_.:-]*)\s*>$/;
  const attr=/\s+([A-Za-z_][A-Za-z0-9_.:-]*)\s*=\s*(?:"([^"<]*)"|'([^'<]*)')/gy;
  const validEntities=v=>!/&(?!amp;|lt;|gt;|quot;|apos;|#(?:[0-9]{1,7}|x[0-9a-fA-F]{1,6});)/.test(v);
  let pos=0,root=false;const stack=[];
  while(pos<s.length){
    token.lastIndex=pos;const m=token.exec(s);if(!m)return false;pos=token.lastIndex;const t=m[0];
    if(t.startsWith('<!--')){if(t.slice(4,-3).includes('--'))return false;continue;}
    if(t.startsWith('<![CDATA[')){if(!stack.length)return false;continue;}
    if(t[0]!=='<'){if(!stack.length){if(t.trim())return false;}else if(!validEntities(t)||t.includes(']]>'))return false;continue;}
    if(t.startsWith('</')){const n=close.exec(t);if(!n||stack.pop()!==n[1])return false;continue;}
    const n=open.exec(t);if(!n)return false;
    if(!stack.length){if(root||!(profile==='svg'?n[1]==='svg':['mxfile','mxGraphModel'].includes(n[1])))return false;root=true;}
    if(profile==='svg'&&!/^(svg|g|defs|path|rect|circle|ellipse|line|polyline|polygon|text|tspan|title|desc|clipPath|mask|linearGradient|radialGradient|stop|marker|pattern|symbol|use)$/.test(n[1]))return false;
    const end=t.endsWith('/>')?t.length-2:t.length-1,seen=new Set();let i=n[0].length;
    while(i<end){
      if(/^\s*$/.test(t.slice(i,end)))break;
      attr.lastIndex=i;const a=attr.exec(t);if(!a||attr.lastIndex>end||seen.has(a[1])||!validEntities(a[2]??a[3]))return false;
      if(profile==='svg'){
        const name=a[1],value=a[2]??a[3];
        // Strict passive subset: reject entity-encoded attribute values,
        // unknown namespaces, CSS escapes/imports and external references.
        if(name==='xmlns'){if(value!=='http://www.w3.org/2000/svg')return false;}
        else if(name==='xmlns:xlink'){if(value!=='http://www.w3.org/1999/xlink')return false;}
        else if(name==='href'||name==='xlink:href'){if(!/^#[A-Za-z0-9_.:-]+$/.test(value))return false;}
        else if(!/^(id|class|version|width|height|x|y|x1|y1|x2|y2|cx|cy|r|rx|ry|fx|fy|fr|d|points|viewBox|preserveAspectRatio|transform|gradientTransform|gradientUnits|spreadMethod|offset|stop-color|stop-opacity|fill|fill-opacity|fill-rule|stroke|stroke-width|stroke-opacity|stroke-linecap|stroke-linejoin|stroke-miterlimit|stroke-dasharray|stroke-dashoffset|opacity|font-family|font-size|font-weight|font-style|text-anchor|text-decoration|dominant-baseline|alignment-baseline|letter-spacing|dx|dy|rotate|textLength|lengthAdjust|clip-path|clip-rule|mask|marker-start|marker-mid|marker-end|markerWidth|markerHeight|markerUnits|refX|refY|orient|patternUnits|patternContentUnits|patternTransform|overflow|visibility|display|pointer-events|shape-rendering|vector-effect|style|color|direction|unicode-bidi|xml:space)$/.test(name)||/[&\\@<>]/.test(value)||/(?:javascript|vbscript|https?|data|file)\s*:/i.test(value)||/url\s*\((?!\s*#[A-Za-z0-9_.:-]+\s*\))/i.test(value)||/(?:expression|var|attr)\s*\(/i.test(value))return false;
      }
      seen.add(a[1]);i=attr.lastIndex;
    }
    if(!t.endsWith('/>')){stack.push(n[1]);if(stack.length>256)return false;}
  }
  return root&&stack.length===0;
}
export function workspaceRelative(root,input,kind='diagram'){
  if(typeof root!=='string'||typeof input!=='string'||!input||input.length>4096||/[\x00-\x1f\x7f]/.test(input))throw fail(400,'Invalid path');
  const paths=/^[A-Za-z]:[\\/]|^\\\\/.test(root)?win32:posix;
  if(!paths.isAbsolute(root)||input.startsWith('~')||input.split(/[\\/]/).some(s=>s==='..'||s==='.'||/[:]/.test(s)&&!(/^[A-Za-z]:$/.test(s)&&paths===win32)))throw fail(400,'Invalid path');
  const relative=paths.relative(root,paths.resolve(root,input));
  if(!relative||paths.isAbsolute(relative)||relative==='..'||relative.startsWith('..'+paths.sep))throw fail(403,'Path outside workspace');
  const parts=relative.split(paths.sep);
  if(parts.some(s=>!s||/[\\/:<>|?*"]/.test(s)||/[. ]$/.test(s)||/^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(s))||!(kind==='pdf'?/\.pdf$/i.test(parts.at(-1)):kind==='svg'?/\.svg$/i.test(parts.at(-1)):kind==='png'?/\.png$/i.test(parts.at(-1)):/\.drawio(?:\.xml)?$/i.test(parts.at(-1))))throw fail(400,'Unsupported workspace file extension');
  return {relative:parts.join('/'),parts,paths};
}
export async function workspaceOperation(ctx,peer,input,signal){
  if(peer?.principal?.kind!=='owner'||peer.signal?.aborted)throw fail(403,'Owner access required');
  if(!input||typeof input.sessionId!=='string'||!input.sessionId||input.sessionId.length>256||!['read','save','create','exportPng','exportSvg','exportPdf'].includes(input.action))throw fail(400,'Invalid workspace request');
  const fs=ctx.get('fs'),sessions=ctx.get('sessions'),sandbox=ctx.get('sandboxPolicy');
  if(!fs||!sessions||!sandbox||typeof fs.writeBytes!=='function'||typeof fs.contains!=='function')throw fail(503,'Guarded DSH filesystem unavailable');
  const session=sessions.get(input.sessionId);
  if(!session)throw fail(409,'Open the workspace session before editing');
  const policy=sandbox.resolve({session});
  if(!policy||typeof policy.workspaceRoot!=='string')throw fail(503,'Workspace policy unavailable');
  const {relative,parts,paths}=workspaceRelative(policy.workspaceRoot,input.path,input.action==='exportPdf'?'pdf':input.action==='exportSvg'?'svg':input.action==='exportPng'?'png':'diagram');
  const root=await fs.resolve(policy.workspaceRoot,{signal});
  const rootInfo=await fs.stat(root,signal);
  const workspaceToken=createHash('sha256').update(JSON.stringify([input.sessionId,root.targetKey])).digest('hex');
  if(input.action==='save'||['exportPng','exportSvg','exportPdf'].includes(input.action)||(input.action==='create'&&!paths.isAbsolute(input.path))){if(input.workspaceToken!==workspaceToken)throw fail(409,'Workspace root changed; reopen the diagram');}
  if(rootInfo?.type!=='directory')throw fail(409,'Workspace root unavailable');
  // Reject symlinks on every requested component; canonical containment is
  // checked again after resolution. The provider enforces the passed policy.
  for(let i=0;i<parts.length;i++){
    const info=await fs.lstat(paths.join(policy.workspaceRoot,...parts.slice(0,i+1)),{},signal);
    const last=i===parts.length-1;
    if(info?.type==='symlink'||(!last&&info?.type!=='directory')||(last&&info&&info.type!=='file'))throw fail(403,'Not a regular workspace diagram');
    if(last&&!info&&!['create','exportPng','exportSvg','exportPdf'].includes(input.action))throw fail(409,'Diagram missing');
  }
  const target=await fs.resolve(relative,{cwd:policy.workspaceRoot,signal});
  if(!fs.contains(root,target)||target.targetKey===root.targetKey)throw fail(403,'Path outside workspace');
  signal?.throwIfAborted();
  if(input.action==='read'){
    const before=await fs.stat(target,signal);
    if(before?.type!=='file'||!versionOk(before.version))throw fail(409,'File version unavailable');
    const bytes=await fs.readBytes(target,signal,LIMIT);
    const xml=new TextDecoder('utf-8',{fatal:true}).decode(bytes);
    const after=await fs.stat(target,signal);
    if(after?.version!==before.version)throw fail(409,'File changed during read');
    if(!diagramXml(xml))throw fail(422,'Invalid Draw.io XML');
    return {xml,version:before.version,path:relative,workspaceToken};
  }
  if(!['workspace-write','danger-full-access'].includes(policy.mode))throw fail(403,'Workspace is read-only under DSH policy');
  let bytes;
  if(input.action==='exportPng'){
    const data=input.xml,prefix='data:image/png;base64,';
    if(typeof data!=='string'||!data.startsWith(prefix)||data.length>Math.ceil(LIMIT/3)*4+prefix.length||!/^[A-Za-z0-9+/]+={0,2}$/.test(data.slice(prefix.length)))throw fail(422,'Invalid PNG');
    bytes=Buffer.from(data.slice(prefix.length),'base64');
    if(bytes.length<33||bytes.length>LIMIT||!bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))||bytes.readUInt32BE(8)!==13||bytes.toString('ascii',12,16)!=='IHDR'||!bytes.readUInt32BE(16)||!bytes.readUInt32BE(20))throw fail(422,'Invalid PNG header');
  }else if(input.action==='exportPdf'){
    try{bytes=Buffer.from(pdfFromWorkspacePayload(input.xml));}catch{throw fail(422,'Invalid or oversized PDF page data');}
  }else if(input.action==='exportSvg'){
    if(!diagramXml(input.xml,'svg'))throw fail(422,'SVG is outside the passive export subset; use PNG instead');
    bytes=Buffer.from(input.xml,'utf8');
  }else{
    if(!diagramXml(input.xml))throw fail(422,'Invalid Draw.io XML or size limit');
    bytes=Buffer.from(input.xml,'utf8');
  }
  if(input.action==='save'&&!versionOk(input.version))throw fail(409,'Missing version; reload first');
  const guard=input.action!=='save'?{kind:'createIfAbsent'}:{kind:'replaceIfVersion',version:input.version};
  const result=await fs.writeBytes(target,bytes,guard,signal,{...policy,mode:'workspace-write'});
  if(!versionOk(result?.version))throw fail(409,'Write outcome uncertain; reload before retrying');
  return {path:relative,version:result.version,workspaceToken};
}
export async function workspaceHandler(ctx,req,res,peer){
  const respond=(status,data)=>{if(!res.destroyed){res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','X-DSH-Drawio-API':'1',...(status===405?{Allow:'POST'}:{})});res.end(JSON.stringify(data));}};
  if(peer?.principal?.kind!=='owner'||peer.signal?.aborted){respond(403,{error:'Owner access required'});return;}
  if(req.method!=='POST'||!String(req.headers['content-type']||'').startsWith('application/json')){respond(405,{error:'POST JSON required'});return;}
  // Browser mutations require a same-origin request in addition to DSH admission.
  if(req.headers.origin==='null'||req.headers['sec-fetch-site']==='cross-site'){respond(403,{error:'Invalid source'});return;}
  const abort=new AbortController();
  const cancel=()=>abort.abort();
  res.once('close',cancel);
  const signal=peer.signal?AbortSignal.any([abort.signal,peer.signal]):abort.signal;
  try{
    const chunks=[];let size=0;
    for await(const chunk of req){size+=chunk.length;if(size>BODY_LIMIT)throw fail(413,'Request too large');chunks.push(chunk);}
    let input;try{input=JSON.parse(Buffer.concat(chunks).toString('utf8'));}catch{throw fail(400,'Invalid JSON');}
    const result=await workspaceOperation(ctx,peer,input,signal);
    respond(200,result);
  }catch(e){
    const conflict=['FS_STALE_VERSION','FS_NOT_OBSERVED','FS_ALREADY_EXISTS','FS_NOT_FOUND'].includes(e?.code);
    const denied=['FS_PERMISSION_DENIED','FS_SANDBOX_DENIED'].includes(e?.code);
    respond(e?.status|| (conflict?409:denied?403:500),{error:e?.status?e.message:conflict?'File changed or already exists':denied?'Workspace write denied':'Workspace operation failed; draft preserved'});
  }finally{res.off('close',cancel);}
}

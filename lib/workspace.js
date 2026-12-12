import { posix,win32 } from 'node:path';
export const WORKSPACE_ROUTE='/dsh-drawio/workspace';
const LIMIT=8*1024*1024, BODY_LIMIT=LIMIT*6+16384;
const fail=(status,message)=>Object.assign(Error(message),{status});
const versionOk=v=>typeof v==='string'&&v.length>0&&v.length<=4096;
export function diagramXml(text){
  return typeof text==='string'&&Buffer.byteLength(text,'utf8')<=LIMIT&&
    !/<\s*!\s*(?:DOCTYPE|ENTITY)\b/i.test(text)&&
    /^<(mxfile|mxGraphModel)(?:\s|\/?>)/.test(text.replace(/^\uFEFF/,'').trimStart().replace(/^<\?xml\s[^?]*\?>\s*/i,''));
}
export function workspaceRelative(root,input){
  if(typeof root!=='string'||typeof input!=='string'||!input||input.length>4096||/[\x00-\x1f\x7f]/.test(input))throw fail(400,'Invalid path');
  const paths=/^[A-Za-z]:[\\/]|^\\\\/.test(root)?win32:posix;
  if(!paths.isAbsolute(root)||input.startsWith('~')||input.split(/[\\/]/).some(s=>s==='..'||s==='.'||/[:]/.test(s)&&!(/^[A-Za-z]:$/.test(s)&&paths===win32)))throw fail(400,'Invalid path');
  const relative=paths.relative(root,paths.resolve(root,input));
  if(!relative||paths.isAbsolute(relative)||relative==='..'||relative.startsWith('..'+paths.sep))throw fail(403,'Path outside workspace');
  const parts=relative.split(paths.sep);
  if(parts.some(s=>!s||/[\\/:<>|?*"]/.test(s)||/[. ]$/.test(s)||/^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(s))||!(/\.drawio(?:\.xml)?$/i.test(parts.at(-1))))throw fail(400,'Only workspace Draw.io files are supported');
  return {relative:parts.join('/'),parts,paths};
}
export async function workspaceOperation(ctx,peer,input,signal){
  if(peer?.principal?.kind!=='owner'||peer.signal?.aborted)throw fail(403,'Owner access required');
  if(!input||typeof input.sessionId!=='string'||!input.sessionId||input.sessionId.length>256||!['read','save','create'].includes(input.action))throw fail(400,'Invalid workspace request');
  const fs=ctx.get('fs'),sessions=ctx.get('sessions'),sandbox=ctx.get('sandboxPolicy');
  if(!fs||!sessions||!sandbox||typeof fs.writeBytes!=='function'||typeof fs.contains!=='function')throw fail(503,'Guarded DSH filesystem unavailable');
  const session=sessions.get(input.sessionId);
  if(!session)throw fail(409,'Open the workspace session before editing');
  const policy=sandbox.resolve({session});
  if(!policy||typeof policy.workspaceRoot!=='string')throw fail(503,'Workspace policy unavailable');
  const {relative,parts,paths}=workspaceRelative(policy.workspaceRoot,input.path);
  const root=await fs.resolve(policy.workspaceRoot,{signal});
  const rootInfo=await fs.stat(root,signal);
  if(rootInfo?.type!=='directory')throw fail(409,'Workspace root unavailable');
  // Reject symlinks on every requested component; canonical containment is
  // checked again after resolution. The provider enforces the passed policy.
  for(let i=0;i<parts.length;i++){
    const info=await fs.lstat(paths.join(policy.workspaceRoot,...parts.slice(0,i+1)),{},signal);
    const last=i===parts.length-1;
    if(info?.type==='symlink'||(!last&&info?.type!=='directory')||(last&&info&&info.type!=='file'))throw fail(403,'Not a regular workspace diagram');
    if(last&&!info&&input.action!=='create')throw fail(409,'Diagram missing');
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
    return {xml,version:before.version,path:relative};
  }
  if(!['workspace-write','danger-full-access'].includes(policy.mode))throw fail(403,'Workspace is read-only under DSH policy');
  if(!diagramXml(input.xml))throw fail(422,'Invalid Draw.io XML or size limit');
  if(input.action==='save'&&!versionOk(input.version))throw fail(409,'Missing version; reload first');
  const guard=input.action==='create'?{kind:'createIfAbsent'}:{kind:'replaceIfVersion',version:input.version};
  const result=await fs.writeBytes(target,Buffer.from(input.xml,'utf8'),guard,signal,{...policy,mode:'workspace-write'});
  if(!versionOk(result?.version))throw fail(409,'Write outcome uncertain; reload before retrying');
  return {path:relative,version:result.version};
}
export async function workspaceHandler(ctx,req,res,peer){
  const respond=(status,data)=>{if(!res.destroyed){res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(JSON.stringify(data));}};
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

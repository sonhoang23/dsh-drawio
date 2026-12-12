// Static asset capability boundary. The normal DSH admission policy remains
// authoritative for ticket issuance and every API/workspace route.
import { randomBytes } from 'node:crypto';
import { createEditorResource,editorPrefix } from './editor-resource.js';
import { injectLocalBridge } from './editor-bridge.js';
import { verifyArchive,readArchive,extractEntry } from '../scripts/editor-archive.mjs';
export const SESSION_PATH='/dsh-drawio/runtime-session';
const TTL=8*60*60*1000,MAX_SESSIONS=64;
function reply(status,data=null) {
  return new Response(data===null?null:JSON.stringify(data),{status,headers:{
    'Cache-Control':'no-store','Content-Type':'application/json; charset=utf-8',
    'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'
  }});
}
function boundOrigin(value,host) {
  if(typeof value!=='string'||typeof host!=='string'||!/^[a-zA-Z0-9.\-:[\]]+$/.test(host))return null;
  try{
    const u=new URL(value),h=new URL(u.protocol+'//'+host);
    if(!['http:','https:'].includes(u.protocol)||u.origin!==value||u.host!==h.host)return null;
    return u.origin;
  }catch{return null;}
}
export function createLocalRuntime({lock,loadArchive,now=Date.now,makeTicket=()=>randomBytes(24).toString('hex')}) {
  const root=editorPrefix(lock),sessions=new Map();
  let archivePromise,active=true;
  function prune(){
    for(const [id,s] of sessions)if(s.expires<=now())sessions.delete(id);
  }
  function getArchive(){
    if(!archivePromise)archivePromise=(async()=>{
      const bytes=await loadArchive();
      verifyArchive(bytes,lock);
      const entries=readArchive(bytes);
      const index=entries.find(e=>e.path==='index.html'&&!e.directory);
      if(!index)throw Error('Missing editor index');
      const indexHtml=injectLocalBridge(extractEntry(bytes,index).toString('utf8'));
      return {entries,extract:e=>extractEntry(bytes,e),indexHtml};
    })().catch(e=>{archivePromise=null;throw e;});
    return archivePromise;
  }
  async function issue(request,peer){
    if(!active||!peer||peer.signal?.aborted)return reply(401);
    if(request.method!=='GET')return reply(405);
    const u=new URL(request.url),origin=boundOrigin(u.searchParams.get('origin'),request.headers.get('host'));
    if(u.pathname!==SESSION_PATH||!origin||u.searchParams.getAll('origin').length!==1)return reply(400);
    // Do not accept a different HTTP(S) initiating origin.
    const headerOrigin=request.headers.get('origin');
    if(headerOrigin&&headerOrigin!==origin)return reply(403);
    try{
      const archive=await getArchive();
      if(!active||peer.signal?.aborted||request.signal.aborted)return reply(401);
      prune();
      if(sessions.size>=MAX_SESSIONS)sessions.delete(sessions.keys().next().value);
      const ticket=makeTicket();
      if(!/^[a-f0-9]{48}$/.test(ticket)||sessions.has(ticket))return reply(503);
      const candidate=createEditorResource({lock,...archive,ticket});
      sessions.set(ticket,{origin,expires:now()+TTL,candidate});
      return reply(200,{prefix:candidate.prefix,expiresAt:now()+TTL});
    }catch{return reply(503,{error:'Local Draw.io archive unavailable or invalid. Run npm run editor:fetch in the plugin checkout.'});}
  }
  async function serve({url,method,headers}){
    // No generic proxy, filesystem route, authentication token, or workspace
    // capability: only the reserved static namespace is owned by middleware.
    if(typeof url!=='string'||!url.startsWith('/dsh-drawio/runtime/'))return null;
    if(!active)return reply(404);
    if(!['GET','HEAD'].includes(method))return reply(405);
    const raw=url.split('?')[0];
    if(!raw.startsWith(root+'/'))return reply(404);
    const ticket=raw.slice(root.length+1).split('/')[0];
    if(!/^[a-f0-9]{48}$/.test(ticket))return reply(404);
    prune();
    const session=sessions.get(ticket);
    if(!session||boundOrigin(session.origin,headers.host)!==session.origin)return reply(404);
    if(headers.origin&&headers.origin!=='null'&&headers.origin!==session.origin)return reply(403);
    const target=new URL(url,session.origin);
    if(target.origin!==session.origin||!target.pathname.startsWith(session.candidate.prefix+'/'))return reply(404);
    return session.candidate.resource(new Request(target,{method}));
  }
  return {issue,serve,dispose(){active=false;sessions.clear();archivePromise=null;}};
}

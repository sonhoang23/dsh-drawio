// Authenticated HTTP handler. Never route workspace requests through the
// static ticket middleware; DSH supplies the admitted Peer for both methods.
import { workspaceHandler } from './workspace.js';
export const API_HEADER='X-DSH-Drawio-API';
export async function sessionHandler(ctx,runtime,req,res,peer){
  if(req.method==='POST')return workspaceHandler(ctx,req,res,peer);
  const respond=async(answer)=>{
    if(res.destroyed)return;
    const bytes=req.method==='HEAD'?undefined:Buffer.from(await answer.arrayBuffer());
    if(res.destroyed)return;
    res.writeHead(answer.status,{...Object.fromEntries(answer.headers),[API_HEADER]:'1'});
    res.end(bytes);
  };
  const reject=(status,extra={})=>respond(new Response(null,{status,headers:{'Cache-Control':'no-store',...extra}}));
  if(!peer||peer.signal?.aborted)return reject(401);
  if(!['GET','HEAD'].includes(req.method))return reject(405,{Allow:'GET, HEAD, POST'});
  const abort=new AbortController(),cancel=()=>abort.abort();
  res.once('close',cancel);
  const signal=peer.signal?AbortSignal.any([peer.signal,abort.signal]):abort.signal;
  try{
    const headers=new Headers();
    for(const [key,value] of Object.entries(req.headers))for(const item of Array.isArray(value)?value:value===undefined?[]:[value])headers.append(key,item);
    const request=new Request(new URL(req.url??'/','http://x'),{method:'GET',headers,signal});
    await respond(await (await runtime()).issue(request,peer));
  }catch{if(!res.headersSent)await reject(503);else res.destroy();}
  finally{res.off('close',cancel);}
}

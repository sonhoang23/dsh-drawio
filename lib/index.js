import { readFile,stat } from 'node:fs/promises';
import { createLocalRuntime,SESSION_PATH } from './editor-host.js';
import { WORKSPACE_ROUTE,workspaceHandler } from './workspace.js';
import { AI_ROUTE,aiHandler } from './ai.js';
import { sessionHandler } from './session-route.js';
export const name='dsh-drawio';
export const inject=['webServer'];
export function apply(ctx){
  ctx.effect(()=>ctx.webServer.register({kind:'exact',path:WORKSPACE_ROUTE,auth:'required',handler:(req,res,peer)=>workspaceHandler(ctx,req,res,peer)}));
  ctx.effect(()=>ctx.webServer.register({kind:'exact',path:AI_ROUTE,auth:'required',handler:(req,res,peer)=>aiHandler(ctx,req,res,peer)}));
  // Linked checkout or explicitly prepared local package; no network on Host startup.
  const lockUrl=new URL('../editor-lock.json',import.meta.url);
  const archiveUrl=new URL('../.editor-cache/draw.war',import.meta.url);
  let runtimePromise;
  function runtime(){
    if(!runtimePromise)runtimePromise=(async()=>{
      const lock=JSON.parse(await readFile(lockUrl,'utf8'));
      return createLocalRuntime({lock,loadArchive:async()=>{
        if((await stat(archiveUrl)).size!==lock.size)throw Error('Unexpected archive size');
        return readFile(archiveUrl);
      }});
    })().catch(e=>{runtimePromise=null;throw e;});
    return runtimePromise;
  }
  // Use the already established editor bootstrap URL for both HTTP methods.
  // The old workspace route remains available to older client bundles.
  ctx.effect(()=>ctx.webServer.register({kind:'exact',path:SESSION_PATH,auth:'required',handler:(req,res,peer)=>sessionHandler(ctx,runtime,req,res,peer)}));
  ctx.on('webserver/request',async(req,res,next)=>{
    if(!req.url?.startsWith('/dsh-drawio/runtime/')){await next();return;}
    if(req.socket?.destroyed||res.destroyed)return;
    let answer;
    try{answer=await (await runtime()).serve({url:req.url,method:req.method,headers:req.headers});}
    catch{answer=new Response(null,{status:503,headers:{'Cache-Control':'no-store'}});}
    if(!answer||res.destroyed)return;
    res.writeHead(answer.status,Object.fromEntries(answer.headers));
    res.end(req.method==='HEAD'?undefined:Buffer.from(await answer.arrayBuffer()));
  });
  ctx.effect(()=>()=>{if(runtimePromise)void runtimePromise.then(r=>r.dispose(),()=>{});});
}

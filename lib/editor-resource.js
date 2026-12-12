// Candidate only: no Host registration until the opaque iframe bridge passes runtime QA.
const TYPES=Object.freeze({
  js:'text/javascript; charset=utf-8',css:'text/css; charset=utf-8',
  json:'application/json; charset=utf-8',xml:'application/xml; charset=utf-8',
  txt:'text/plain; charset=utf-8',svg:'image/svg+xml',png:'image/png',
  jpg:'image/jpeg',jpeg:'image/jpeg',gif:'image/gif',webp:'image/webp',ico:'image/x-icon',
  woff:'font/woff',woff2:'font/woff2',ttf:'font/ttf',otf:'font/otf',wasm:'application/wasm'
});
const ROOTS=new Set(['js','styles','resources','images','img','shapes','stencils','templates','math','fonts','mxgraph']);
export function publicAssetType(path) {
  if (typeof path!=='string' || path.length>512 || /[\\:\x00-\x1f\x7f]/.test(path)) return null;
  const parts=path.split('/');
  if (parts.some(p=>!p||p==='.'||p==='..'||p.startsWith('.'))) return null;
  if (path==='favicon.ico') return TYPES.ico;
  if (!ROOTS.has(parts[0])) return null;
  const ext=parts.at(-1).split('.').at(-1).toLowerCase();
  return Object.hasOwn(TYPES,ext)?TYPES[ext]:null;
}
export function editorPrefix(lock) {
  if (!/^v\d+\.\d+\.\d+$/.test(lock.version) || !/^[a-f0-9]{64}$/.test(lock.sha256)) throw Error('Invalid editor pin');
  return '/dsh-drawio/runtime/'+lock.version+'-'+lock.sha256;
}
function response(status,body,headers={}) {
  return new Response(body,{status,headers:{'Cache-Control':'no-store, no-transform','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer',...headers}});
}
export function editorCsp(url,prefix) {
  const u=new URL(url);
  if (!['http:','https:'].includes(u.protocol) || u.username || u.password) throw Error('Invalid editor origin');
  const root=u.origin+prefix+'/';
  // URL-bound sources, not a wildcard or unrestricted same-origin permission.
  return [
    'sandbox allow-scripts',
    "default-src 'none'",
    "script-src "+root+" 'unsafe-inline' 'unsafe-eval'",
    "style-src "+root+" 'unsafe-inline'",
    'img-src '+root+' data: blob:',
    'font-src '+root+' data:',
    'connect-src '+root,
    'worker-src '+root+' blob:',
    'manifest-src '+root,
    "object-src 'none'","frame-src 'none'","base-uri 'none'","form-action 'none'","frame-ancestors 'self'"
  ].join('; ');
}
function decodePath(pathname,prefix) {
  if (!pathname.startsWith(prefix+'/')) return null;
  const raw=pathname.slice(prefix.length+1);
  if (!raw || /%(?:2f|5c|00)/i.test(raw)) return null;
  try {
    const path=raw.split('/').map(decodeURIComponent).join('/');
    if (path.includes('%') || path.includes('\\') || path.split('/').some(p=>!p||p==='.'||p==='..')) return null;
    return path;
  } catch { return null; }
}
export function createEditorResource({lock,entries,extract,indexHtml=null,ticket=null}) {
  if(ticket!==null && !/^[a-f0-9]{48}$/.test(ticket))throw Error('Invalid asset ticket');
  const prefix=editorPrefix(lock)+(ticket?'/'+ticket:'');
  const assets=new Map();
  for (const entry of entries) if (!entry.directory && publicAssetType(entry.path)) assets.set(entry.path,entry);
  const policy={
    'Access-Control-Allow-Origin':'null',
    'Cross-Origin-Resource-Policy':'cross-origin',
    'Permissions-Policy':'camera=(), microphone=(), geolocation=(), payment=(), usb=()'
  };
  async function resource(request) {
    if (!['GET','HEAD'].includes(request.method)) return response(405,null,{'Allow':'GET, HEAD'});
    const url=new URL(request.url),path=decodePath(url.pathname,prefix);
    if (!path) return response(404,null);
    if (path==='index.html') {
      // A raw upstream index is not automatically exposed: the caller must supply an audited entrypoint.
      if (typeof indexHtml!=='string' || !indexHtml.length) return response(503,null);
      return response(200,request.method==='HEAD'?null:indexHtml,{
        ...policy,'Content-Type':'text/html; charset=utf-8','Content-Security-Policy':editorCsp(url,prefix)
      });
    }
    const entry=assets.get(path);
    if (!entry) return response(404,null);
    try {
      const bytes=extract(entry);
      const type=publicAssetType(path);
      return response(200,request.method==='HEAD'?null:bytes,{
        ...policy,'Content-Type':type,'Content-Length':String(bytes.length),
        'Cache-Control':ticket?'private, max-age=3600, immutable, no-transform':'public, max-age=31536000, immutable, no-transform',
        'Content-Security-Policy':"sandbox; default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'self'"
      });
    } catch { return response(500,null); }
  }
  return {prefix,resource,assetCount:assets.size};
}

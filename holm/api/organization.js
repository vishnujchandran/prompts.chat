// Used ONLY for releases shared under v0.1.0's restricted audience.
const privateHeaders = {
  'Cache-Control':'private, no-store, max-age=0', Vary:'Cookie, Authorization',
  'X-Content-Type-Options':'nosniff', 'Referrer-Policy':'no-referrer',
  'X-Robots-Tag':'noindex, nofollow',
};
const csp="default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'";
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const answer=(body,status,type,head=false)=>new Response(head?null:body,{status,headers:{...privateHeaders,'Content-Type':type,'Content-Security-Policy':csp}});
export function mayReadLegacy(h,m){
  if(!m?.id || !h.auth.isLoggedIn()) return false;
  try {
    const ids=JSON.parse(h.env.get('ORG_MEMBER_IDS','[]'));
    return Array.isArray(ids)&&ids.length<=500&&ids.every(id=>typeof id==='string'&&id.length>0&&id.length<=128)&&ids.includes(m.id);
  } catch {return false;}
}
export function welcome(req,url,h){
  return answer(req.method==='HEAD'?null:h.private.read('welcome.html').replaceAll('__SOCIAL_CARD_URL__',()=>esc(new URL('/og.png',url.origin).href)),200,'text/html; charset=utf-8',req.method==='HEAD');
}
export function protectedFile(h,path,head=false){
  const files=h.private.readJSON('delivery-map.json');
  if(!Object.prototype.hasOwnProperty.call(files,path))return null;
  const [file,type]=files[path];
  if(type==='redirect')return new Response(null,{status:302,headers:{...privateHeaders,Location:file}});
  return answer(head?null:h.private.read(file),200,type,head);
}
export function protectedWeb(req,h,path){
  if(!['GET','HEAD'].includes(req.method))return answer(null,405,'text/plain');
  const head=req.method==='HEAD';
  if(path==='/')return answer(head?null:h.private.read('home-shell.html'),200,'text/html; charset=utf-8',head);
  if(/^\/promptmasters\/?$/.test(path))return answer(head?null:h.private.read('promptmasters-shell.html'),200,'text/html; charset=utf-8',head);
  const directory=/^\/(bots\/teams|bots|skills)\/?$/.exec(path)?.[1];
  if(directory){
    const name=directory==='bots/teams'?'teams':directory;
    return answer(head?null:h.private.read(name+'-shell.html'),200,'text/html; charset=utf-8',head);
  }
  const exact=protectedFile(h,path,head);if(exact)return exact;
  if(path.startsWith('/data/')||path.startsWith('/i18n/')||/\.[^/]+$/.test(path))return answer(null,404,'text/plain');
  if(/^\/prompts\/?$/.test(path))return protectedFile(h,'/prompts/index.html',head);
  if(/^\/prompts\/(?!new\/?$)[^/.]+\/?$/.test(path))return answer(head?null:h.private.read('prompt-detail-shell.html'),200,'text/html; charset=utf-8',head);
  return protectedFile(h,'/index.html',head);
}

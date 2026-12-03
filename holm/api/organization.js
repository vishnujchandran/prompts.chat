// The roster is installation-scoped operator configuration, never a request header,
// email domain, client claim, node-wide sign-up, or a privileged role shortcut.
const privateHeaders = {
  'Cache-Control':'private, no-store, max-age=0', Vary:'Cookie, Authorization',
  'X-Content-Type-Options':'nosniff', 'Referrer-Policy':'no-referrer',
  'X-Robots-Tag':'noindex, nofollow',
};
const csp="default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'";
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const answer=(body,status,type,head=false)=>new Response(head?null:body,{status,headers:{...privateHeaders,'Content-Type':type,'Content-Security-Policy':csp}});
export function admitted(h,m){
  if(!m?.id || !h.auth.isLoggedIn()) return false;
  try {
    const ids=JSON.parse(h.env.get('ORG_MEMBER_IDS','[]'));
    return Array.isArray(ids)&&ids.length<=500&&ids.every(id=>typeof id==='string'&&id.length>0&&id.length<=128)&&ids.includes(m.id);
  } catch {return false;}
}
export function gate(req,url,h,member,loginURL){
  if(!member && url.pathname==='/' && ['GET','HEAD'].includes(req.method))
    return answer(req.method==='HEAD'?null:h.private.read('welcome.html').replaceAll('__SOCIAL_CARD_URL__',()=>esc(new URL('/og.png',url.origin).href)),200,'text/html; charset=utf-8',req.method==='HEAD');
  const status=member?403:401;
  if(url.pathname==='/api/access' && req.method==='GET')return answer(JSON.stringify({approved:false,...(member?{memberId:member.id}:{})}),status,'application/json');
  if(url.pathname.startsWith('/api/')||url.pathname.startsWith('/data/')||url.pathname.startsWith('/i18n/')||!['GET','HEAD'].includes(req.method)||/\.(?:js|json|css)$/.test(url.pathname))
    return answer(JSON.stringify({error:member?'organization_membership_required':'sign_in_required'}),status,'application/json',req.method==='HEAD');
  const title=member?'Organization access required':'Sign in to Prompt Library';
  const detail=member?'This account has not been approved for this organization. Give your member ID to your organization administrator.':'This library is restricted to approved organization members.';
  return answer(`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title><main style="font:1rem/1.6 system-ui;max-width:34rem;margin:12vh auto;padding:1rem"><h1>${title}</h1><p>${detail}</p>${member?`<p>Member ID: <code>${esc(member.id)}</code></p>`:loginURL?`<a href="${esc(loginURL)}">Sign in</a>`:''}</main></html>`,status,'text/html; charset=utf-8',req.method==='HEAD');
}
export function protectedFile(h,path,head=false){
  const files=h.private.readJSON('delivery-map.json');
  if(!Object.prototype.hasOwnProperty.call(files,path))return null;
  const [file,type]=files[path];
  return answer(head?null:h.private.read(file),200,type,head);
}
export function protectedWeb(req,h,path){
  if(!['GET','HEAD'].includes(req.method))return answer(null,405,'text/plain');
  const head=req.method==='HEAD';
  const exact=protectedFile(h,path,head);if(exact)return exact;
  if(path.startsWith('/data/')||path.startsWith('/i18n/')||/\.[^/]+$/.test(path))return answer(null,404,'text/plain');
  return protectedFile(h,'/index.html',head);
}

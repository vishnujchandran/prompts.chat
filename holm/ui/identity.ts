import { toast } from 'sonner';

type Identity = {member:null | {id:string;name:string;picture:string|null};login?:string;account?:string;logout?:string;preview?:boolean};
export let identity:Identity|null=null;
export async function loadIdentity() {
  try {
    const back=location.pathname+location.search;
    const res=await fetch('/api/session?return='+encodeURIComponent(back),{cache:'no-store'});
    if(!res.ok)throw Error();
    const data=await res.json();
    if(typeof data!=='object'|| !('member' in data))throw Error();
    identity=data;
  }catch{identity=null;}
}
export function sessionData(){const m=identity?.member;return m?{user:{id:m.id,name:m.name,username:m.name,image:m.picture}}:null;}
export async function signOut(){
  if(!identity?.logout)return;
  try{const res=await fetch(identity.logout,{method:'POST',headers:{Accept:'application/json'},referrerPolicy:'strict-origin',redirect:'error'});if(!res.ok)throw Error();location.replace('/');}
  catch{toast.error('Sign out failed. Please try again.');}
}
// The server checks membership on every request. Also lock a previously rendered
// tab on logout/revocation/account switch, including restores from browser history.
let checking=false;
async function recheckAccess(){
  if(checking||!identity?.member||document.hidden)return;
  checking=true;
  try{
    const r=await fetch('/api/access',{cache:'no-store',credentials:'same-origin'});
    const a=r.ok?await r.json():null;
    if(!a?.approved||a.memberId!==identity.member.id)throw Error('Access changed');
  }catch{
    const root=document.getElementById('root');
    if(root){const link=document.createElement('a');link.href=location.href;link.textContent='Recheck organization access';root.replaceChildren(link);}
    identity=null;
    location.reload();
  }finally{checking=false;}
}
window.addEventListener('pageshow',e=>{if(e.persisted)recheckAccess()});
window.addEventListener('focus',recheckAccess);
window.addEventListener('visibilitychange',recheckAccess);
window.setInterval(recheckAccess,30000);

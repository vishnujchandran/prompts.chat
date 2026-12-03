import { identity } from './identity';
let revision:number|undefined, createKey:string|undefined;
export function beginEdit(v:number|undefined){revision=v;createKey=undefined;}
export function memberHeaders(){if(!identity?.member)throw Error('Sign in required');return {'X-Member':identity.member.id};}
export async function writePrivatePrompt(url:string,init:RequestInit){
 const creation=init.method==='POST';if(creation && !createKey)createKey='pvt'+crypto.randomUUID().replaceAll('-','');
 return fetch(url,{...init,cache:'no-store',referrerPolicy:'strict-origin',headers:{...init.headers,...memberHeaders(),...(JSON.parse(String(init.body)).isPrivate===false?{'X-Publish':'public'}:{}),...(creation?{'Idempotency-Key':createKey!}:{'If-Match':String(revision)})}});
}
export async function privateRead(path:string){const r=await fetch(path,{headers:memberHeaders(),cache:'no-store'});if(!r.ok)throw Error(r.status===404?'Prompt not found.':r.status===401||r.status===403?'Session changed. Reload to continue.':'Could not load private prompts.');return r.json();}

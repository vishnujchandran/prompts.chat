import {identity} from './identity';
// Keep upstream payloads intact; only the transport, session binding and revisions differ.
export function authoringWrite(url:string,init:RequestInit,createKey:string,revision?:number){
  if(!identity?.member) throw Error('Sign in required');
  return fetch(url.replace(/^\/api\/prompts(?=\/|$)/,'/api/bots'),{...init,cache:'no-store',referrerPolicy:'strict-origin',headers:{...init.headers,'X-Member':identity.member.id,...(revision?{'If-Match':String(revision)}:{'Idempotency-Key':createKey})}});
}

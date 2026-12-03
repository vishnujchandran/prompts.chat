// Failure injection for the two distinct DS realms. Browser tests separately run on Holm.
import test from 'node:test';
import assert from 'node:assert/strict';
import {privatePrompts} from '../api/private-prompts.js';
import {applyVisibility,published} from '../api/publication.js';
function realm(){
  let tables={},serial=0;
  function ops(t){const rows=k=>t[k]??=[],matches=(row,q)=>Object.keys(q).every(k=>row[k]===q[k]);return {
    findOne:(k,q)=>rows(k).find(r=>matches(r,q)),count:(k,q)=>rows(k).filter(r=>matches(r,q)).length,
    insert:(k,x)=>rows(k).push({...x,id:String(++serial)}),update:(k,q,changes)=>Object.assign(rows(k).find(r=>matches(r,q)),changes.$set),delete:(k,q)=>{t[k]=rows(k).filter(r=>!matches(r,q))}
  }}
  return {findOne:(...args)=>ops(tables).findOne(...args),transaction(fn){const copy=structuredClone(tables),out=fn(ops(copy));if(this.fail){this.fail=false;throw Error('injected commit failure')}tables=copy;return out;}};
}
function setup(){
 const m={id:'a',name:'Author'},ds=realm(),priv=realm(),h={auth:{getMember:()=>m,isLoggedIn:()=>true},app:{ds,member:{ds:priv}}};
 const root='https://local.invalid',id='pvt'+'a'.repeat(32),path='/api/prompts';
 async function save(revision,isPrivate,content){return privatePrompts(new Request(root+path+(revision?'/'+id:''),{method:revision?'PATCH':'POST',headers:{'Content-Type':'application/json','X-Member':'a',Origin:root,'X-Publish':'public','Idempotency-Key':id,'If-Match':String(revision)},body:JSON.stringify({title:'Title',type:'TEXT',content,isPrivate})}),h)}
 const visible=k=>published(new Request(root+'/api/published/'+k),{...h,auth:{getMember:()=>null}},'/api/published/'+k);
 return {h,ds,priv,id,m,save,visible};
}
test('interrupted public projection never exposes draft; identical retry completes it',async()=>{
 const f=setup();await f.save(0,true,'private first');f.ds.fail=true;
 await assert.rejects(f.save(1,false,'explicitly released'),/injected/);
 const key=f.priv.findOne('private_prompts',{key:f.id}).releaseKey;assert.equal(f.visible(key).status,404);
 const retry=await f.save(1,false,'explicitly released');assert.equal(retry.status,200);assert.equal((await retry.json()).id,key);
 const body=await f.visible(key).json();assert.equal(body.content,'explicitly released');assert.equal(body.editKey,undefined);
});
test('withdrawal survives interrupted member write and delayed replay at the same revision',async()=>{
 const f=setup();const {id:key}=await (await f.save(0,false,'was public')).json();const old=structuredClone(f.priv.findOne('private_prompts',{key:f.id}));
 f.priv.fail=true;await assert.rejects(f.save(1,true,'never public'),/injected/);
 assert.equal(f.visible(key).status,404);assert.equal(applyVisibility(f.ds,f.m,f.id,old).status,409);
 assert.equal((await f.save(1,true,'never public')).status,200);assert.equal(f.visible(key).status,404);
 assert.equal(applyVisibility(f.ds,f.m,f.id,old).status,409);assert.equal(f.visible(key).status,404);
 const again=await f.save(2,false,'public again');assert.equal((await again.json()).id,key);assert.equal((await f.visible(key).json()).content,'public again');
});

// Failure injection for the two distinct DS realms. Browser tests separately run on Holm.
import test from 'node:test';
import assert from 'node:assert/strict';
import {textChanges} from '../api/text-changes.js';
import {privatePrompts} from '../api/private-prompts.js';
import {applyVisibility,published} from '../api/publication.js';
function realm(){
  let tables={},serial=0;
  function ops(t){const rows=k=>t[k]??=[],matches=(row,q)=>Object.keys(q).every(k=>row[k]===q[k]);return {
    find:(k,q)=>rows(k).filter(r=>matches(r,q)),findOne:(k,q)=>rows(k).find(r=>matches(r,q)),count:(k,q)=>rows(k).filter(r=>matches(r,q)).length,
    insert:(k,x)=>rows(k).push({...x,id:String(++serial)}),update:(k,q,changes)=>Object.assign(rows(k).find(r=>matches(r,q)),changes.$set),delete:(k,q)=>{t[k]=rows(k).filter(r=>!matches(r,q))}
  }}
  return {find:(...args)=>ops(tables).find(...args),findOne:(...args)=>ops(tables).findOne(...args),transaction(fn){const copy=structuredClone(tables),out=fn(ops(copy));if(this.fail){this.fail=false;throw Error('injected commit failure')}tables=copy;return out;}};
}
function setup(){
 const m={id:'a',name:'Author'},ds=realm(),priv=realm(),h={auth:{getMember:()=>m,isLoggedIn:()=>true},app:{ds,member:{ds:priv}}};
 const root='https://local.invalid',id='pvt'+'a'.repeat(32),path='/api/prompts';
 async function save(revision,isPrivate,content,consent='web'){return privatePrompts(new Request(root+path+(revision?'/'+id:''),{method:revision?'PATCH':'POST',headers:{'Content-Type':'application/json','X-Member':'a',Origin:root,'X-Publish':consent,'Idempotency-Key':id,'If-Match':String(revision)},body:JSON.stringify({title:'Title',type:'TEXT',content,isPrivate})}),h)}
 const visible=k=>published(new Request(root+'/api/published/'+k),{...h,auth:{getMember:()=>null}},'/api/published/'+k);
 return {h,ds,priv,id,m,save,visible};
}
// Exercise the two-realm approval protocol, not just the HTTP happy path.
async function reviewCase(){
 const f=setup();const {id:pub}=await (await f.save(0,false,'original')).json();
 const owner=f.h,bob={...owner,auth:{getMember:()=>({id:'b',name:'Bob'}),isLoggedIn:()=>true},app:{ds:f.ds,member:{ds:realm()}}},guest={...owner,auth:{getMember:()=>null,isLoggedIn:()=>false}};
 const base='/api/prompts/'+pub+'/changes',origin='https://local.invalid';
 async function call(h,method,suffix='',data,headers={}){const path=base+suffix;return textChanges(new Request(origin+path,{method,headers:{Origin:origin,'Content-Type':'application/json','X-Member':h.auth.getMember()?.id||'',...headers},...(data?{body:JSON.stringify(data)}:{})}),h,path)}
 const titleOnly={proposedContent:'original',proposedTitle:'New title',reason:'clarity'},head={'If-Match':'1','Idempotency-Key':crypto.randomUUID()};
 return {f,pub,owner,bob,guest,call,titleOnly,head};
}
test('two realms: exactly one version for a title-only acceptance, even after failed projection',async()=>{
 const {f,pub,owner,bob,call,titleOnly,head}=await reviewCase();const {id}=await (await call(bob,'POST','',titleOnly,head)).json();const target='/'+id;
 assert.equal((await (await call(bob,'POST','',titleOnly,head)).json()).id,id);
 assert.equal((await call(bob,'POST','',{...titleOnly,reason:'different'},head)).status,409);
 assert.equal((await call(bob,'PATCH',target,{status:'APPROVED'})).status,403);
 f.ds.fail=true;await assert.rejects(call(owner,'PATCH',target,{status:'APPROVED'}),/injected/);
 assert.equal((await f.visible(pub).json()).title,'Title');assert.equal(f.priv.findOne('private_prompts',{key:f.id}).version,2);
 assert.equal((await call(owner,'PATCH',target,{status:'REJECTED'})).status,409);
 for(let i=0;i<2;i++)assert.equal((await call(owner,'PATCH',target,{status:'APPROVED'})).status,200);
 assert.equal((await f.visible(pub).json()).title,'New title');assert.equal(f.priv.find('private_prompt_versions',{key:f.id}).length,2);
});
test('stale approval cannot overwrite a newer edit, rejection leaves body untouched, withdrawal revokes proposal even after re-sharing',async()=>{
 const {f,pub,owner,bob,guest,call,titleOnly,head}=await reviewCase();
 assert.equal((await call(guest,'POST','',titleOnly,head)).status,401);assert.equal((await call(owner,'POST','',titleOnly,head)).status,403);
 assert.equal((await call(bob,'POST','',titleOnly,{...head,Origin:'https://wrong.invalid'})).status,403);
 const {id}=await (await call(bob,'POST','',{...titleOnly,proposedContent:'suggestion'},head)).json();const path='/'+id;
 assert.equal((await call(guest,'GET',path)).status,200);await f.save(1,false,'owner edit');
 assert.equal((await call(owner,'PATCH',path,{status:'APPROVED'})).status,409);
 assert.equal((await call(owner,'PATCH',path,{status:'REJECTED'})).status,200);assert.equal((await f.visible(pub).json()).content,'owner edit');
 await f.save(2,true,'secret');for(const h of [owner,bob,guest]){const r=await call(h,'GET',path);assert.equal(r.status,404);assert.ok(!(await r.text()).includes('suggestion'));}
 await f.save(3,false,'reshared');assert.equal((await call(guest,'GET',path)).status,404);assert.deepEqual((await (await call(guest,'GET')).json()).changes,[]);
});
test('simultaneous approvals apply once; a failed member transaction leaves the proposal pending',async()=>{
 const {f,pub,owner,bob,call,titleOnly,head}=await reviewCase();const {id}=await (await call(bob,'POST','',titleOnly,head)).json();const path='/'+id;
 f.priv.fail=true;await assert.rejects(call(owner,'PATCH',path,{status:'APPROVED'}),/injected/);
 assert.equal(f.priv.findOne('private_prompts',{key:f.id}).revision,1);assert.equal((await (await call(bob,'GET',path)).json()).status,'PENDING');
 const results=await Promise.all([1,2].map(()=>call(owner,'PATCH',path,{status:'APPROVED'})));assert.deepEqual(results.map(r=>r.status),[200,200]);
 assert.equal(f.priv.find('private_prompt_versions',{key:f.id}).length,2);assert.equal((await f.visible(pub).json()).reviewRevision,2);
});
test('legacy shares, withdrawn prompts, stale proposal screens and spoofed identities cannot create proposals',async()=>{
 const {f,pub,bob,call,titleOnly,head}=await reviewCase();assert.equal((await call(bob,'POST','',titleOnly,{...head,'X-Member':f.m.id})).status,403);
 await f.save(1,false,'newer');assert.equal((await call(bob,'POST','',titleOnly,head)).status,409);
 f.ds.transaction(tx=>tx.update('published_index',{key:pub},{$set:{audience:'legacy'}}));assert.equal((await call(bob,'GET')).status,404);assert.equal((await call(bob,'POST','',titleOnly,{...head,'If-Match':'2'})).status,404);
});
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
test('upgrade preserves legacy audience on listing, direct lookup, edit and republish',async()=>{
 const f=setup(),key='pub'+'b'.repeat(32);
 assert.equal((await f.save(0,false,'old client','public')).status,400);
 await f.save(0,true,'original');
 f.priv.transaction(tx=>tx.update('private_prompts',{key:f.id},{$set:{releaseKey:key,isPrivate:false}}));
 applyVisibility(f.ds,f.m,f.id,{...f.priv.findOne('private_prompts',{key:f.id}),releaseKey:key});
 const route='/api/published',req=new Request('https://local.invalid'+route);
 const outsider={...f.h,auth:{getMember:()=>({id:'other'}),isLoggedIn:()=>true}};
 assert.equal((await published(req,outsider,route).json()).rows.length,0);
 assert.equal((await published(req,outsider,route,true).json()).rows.length,1);
 assert.equal(published(req,outsider,route+'/'+key).status,404);
 for(const [rev,priv] of [[1,false],[2,true],[3,false]]){assert.equal((await f.save(rev,priv,'revised')).status,200);assert.equal(f.visible(key).status,404)}
});

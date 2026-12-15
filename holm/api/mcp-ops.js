const clampLimit=(value,max=25,def=10)=>Number.isInteger(value)?Math.min(Math.max(value,1),max):def;
const clean=(value,max=Infinity)=>String(value??'').trim().slice(0,max);
const text=value=>String(value??'').toLowerCase().trim();
const now=()=>new Date().toISOString();
const uuid=prefix=>prefix+crypto.randomUUID().replace(/-/g,'');
function promptSummary(row){const {key,title,description,excerpt,author,categoryId,tagIds,date}=row;return {id:key,title,description,excerpt,author,categoryId,tagIds,date,type:'TEXT',url:'/prompts/'+key};}
function botSummary(row){const {key,title,name,description,author,platforms,categoryId,tagIds,icon,color,computerRequirements}=row;return {id:key,title:title||name,description,author,platforms,categoryId,tagIds,icon,color,computerRequirements,url:'/bots/'+key};}
function ownSummary(doc){return {id:doc.key,publicId:doc.releaseKey||null,title:doc.title,description:doc.description||'',isPrivate:doc.isPrivate,revision:doc.revision,version:doc.version,updatedAt:doc.updatedAt,url:'/prompts/'+(doc.isPrivate?doc.key:doc.releaseKey)};}
function bodyFields(input, old={}){
  const title=input.title===undefined?old.title:clean(input.title,200), content=input.content===undefined?old.content:clean(input.content,32768), description=input.description===undefined?(old.description||''):clean(input.description,500);
  if(!title||!content)return null;
  return {title,content,description};
}
function projectPublic(tx, member, draftKey, doc){
  let releaseKey=doc.releaseKey;
  if(!releaseKey)releaseKey=uuid('pub');
  const row=tx.findOne('published_index',{key:releaseKey}), body=tx.findOne('published_bodies',{key:releaseKey}), fence=tx.findOne('publication_fences',{key:releaseKey});
  const projection={key:releaseKey,audience:'web',title:doc.title,description:doc.description||'',excerpt:doc.content.replace(/\s+/g,' ').slice(0,140),author:member.name||'Member',categoryId:doc.categoryId||'',tagIds:doc.tagIds||[],date:row?.date||now()};
  if(row)tx.update('published_index',{id:row.id},{$set:projection});else tx.insert('published_index',projection);
  if(body)tx.update('published_bodies',{id:body.id},{$set:{key:releaseKey,content:doc.content}});else tx.insert('published_bodies',{key:releaseKey,content:doc.content});
  const fenceData={key:releaseKey,owner:member.id,draftKey,revision:doc.revision};
  if(fence)tx.update('publication_fences',{id:fence.id},{$set:fenceData});else tx.insert('publication_fences',fenceData);
  return releaseKey;
}
function withdrawPublic(tx, releaseKey){
  if(!releaseKey)return;
  const row=tx.findOne('published_index',{key:releaseKey}), body=tx.findOne('published_bodies',{key:releaseKey});
  if(row)tx.delete('published_index',{id:row.id});
  if(body)tx.delete('published_bodies',{id:body.id});
  for(const change of tx.find('text_changes',{pub:releaseKey},{limit:16})){
    tx.delete('text_change_bodies',{change:change.change});
    tx.delete('text_changes',{id:change.id});
  }
}
function requireMember(ctx){return ctx.subject?.member?.id?ctx.subject.member:null;}

export function searchPrompts(input, env) {
  const ds=env.holm.app.ds, q=text(input.query), limit=clampLimit(input.limit);
  let rows=ds.find('published_index',{audience:'web'},{limit:50,order:'desc'});
  if(q)rows=rows.filter(row=>text([row.title,row.description,row.excerpt,row.author].join(' ')).includes(q));
  return {results:rows.slice(0,limit).map(promptSummary), total:rows.length, note:'Search covers public prompts published on this Holm installation.'};
}
export function getPrompt({id}, env) {
  const ds=env.holm.app.ds, row=ds.findOne('published_index',{key:id, audience:'web'}), body=row&&ds.findOne('published_bodies',{key:id});
  if(!row||!body)return {found:false, error:'not_found'};
  return {found:true, prompt:{...promptSummary(row), content:body.content}};
}
export function searchBots(input, env) {
  const ds=env.holm.app.ds, q=text(input.query), limit=clampLimit(input.limit);
  let rows=ds.find('authored_bots',{}, {limit:64,order:'desc'}).filter(row=>!row.isPrivate);
  if(q)rows=rows.filter(row=>text([row.title,row.name,row.description,row.author,(row.platforms||[]).join(' ')].join(' ')).includes(q));
  return {results:rows.slice(0,limit).map(botSummary), total:rows.length, note:'Search covers public local bot summaries stored on this Holm installation.'};
}
export function getBot({id}, env) {
  const ds=env.holm.app.ds, row=ds.findOne('authored_bots',{key:id});
  if(!row||row.isPrivate)return {found:false, error:'not_found'};
  const body=ds.findOne('authored_bots_body',{key:id})?.value;
  return {found:true, bot:{...botSummary(row), content:body?.content??'', config:body?.config??null}};
}

export function listMyPrompts(input, env, ctx) {
  if(!requireMember(ctx))return {ok:false,error:'user_required'};
  const rows=env.holm.app.member.ds.find('private_prompts',{}, {limit:clampLimit(input.limit,50,20),order:'desc'});
  return {ok:true,prompts:rows.map(ownSummary)};
}
export function getMyPrompt({id}, env, ctx) {
  if(!requireMember(ctx))return {ok:false,error:'user_required'};
  const doc=env.holm.app.member.ds.findOne('private_prompts',{key:id});
  return doc?{ok:true,prompt:{...ownSummary(doc),content:doc.content}}:{ok:false,error:'not_found'};
}
export function createPrompt(input, env, ctx) {
  const member=requireMember(ctx);if(!member)return {ok:false,error:'user_required'};
  const fields=bodyFields(input);if(!fields)return {ok:false,error:'invalid_prompt'};
  const t=now(), key=uuid('pvt'), publish=input.publish===true;
  let doc={...fields,categoryId:'',tagIds:[],requiresMediaUpload:false,requiredMediaType:'IMAGE',requiredMediaCount:1,bestWithModels:[],bestWithMCP:[],workflowLink:'',isPrivate:!publish,type:'TEXT',audience:publish?'web':null,key,version:1,revision:1,updatedAt:t,releaseKey:null,createdAt:t};
  env.holm.app.member.ds.transaction(tx=>{tx.insert('private_prompts',doc);tx.insert('private_prompt_versions',{key,version:1,content:doc.content,createdAt:t,changeNote:'Initial version'});});
  if(publish){const releaseKey=env.holm.app.ds.transaction(tx=>projectPublic(tx,member,key,doc));doc={...doc,releaseKey};env.holm.app.member.ds.update('private_prompts',{key},{$set:{releaseKey,isPrivate:false,audience:'web'}});}
  return {ok:true,prompt:ownSummary(doc)};
}
export function updatePrompt(input, env, ctx) {
  const member=requireMember(ctx);if(!member)return {ok:false,error:'user_required'};
  const ds=env.holm.app.member.ds, old=ds.findOne('private_prompts',{key:input.id});if(!old)return {ok:false,error:'not_found'};
  if(input.expectedRevision&&input.expectedRevision!==old.revision)return {ok:false,error:'stale_revision',currentRevision:old.revision};
  const fields=bodyFields(input,old);if(!fields)return {ok:false,error:'invalid_prompt'};
  const changed=fields.content!==old.content, doc={...old,...fields,revision:old.revision+1,version:old.version+(changed?1:0),updatedAt:now()};
  ds.transaction(tx=>{tx.update('private_prompts',{key:old.key},{$set:doc});if(changed)tx.insert('private_prompt_versions',{key:old.key,version:doc.version,content:doc.content,createdAt:doc.updatedAt,changeNote:'Content updated'});});
  if(!doc.isPrivate&&doc.releaseKey)env.holm.app.ds.transaction(tx=>projectPublic(tx,member,doc.key,doc));
  return {ok:true,prompt:ownSummary(doc)};
}
export function deletePrompt({id}, env, ctx) {
  if(!requireMember(ctx))return {ok:false,error:'user_required'};
  const ds=env.holm.app.member.ds, old=ds.findOne('private_prompts',{key:id});if(!old)return {ok:false,error:'not_found'};
  if(old.releaseKey)env.holm.app.ds.transaction(tx=>withdrawPublic(tx,old.releaseKey));
  ds.transaction(tx=>{tx.delete('private_prompts',{key:id});for(const row of tx.find('private_prompt_versions',{key:id},{limit:100}))tx.delete('private_prompt_versions',{id:row.id});});
  return {ok:true,deleted:true,id};
}
export function publishPrompt(input, env, ctx) {
  const member=requireMember(ctx);if(!member)return {ok:false,error:'user_required'};
  const ds=env.holm.app.member.ds, old=ds.findOne('private_prompts',{key:input.id});if(!old)return {ok:false,error:'not_found'};
  if(input.expectedRevision&&input.expectedRevision!==old.revision)return {ok:false,error:'stale_revision',currentRevision:old.revision};
  const doc={...old,isPrivate:false,audience:'web',revision:old.revision+1,updatedAt:now()};
  const releaseKey=env.holm.app.ds.transaction(tx=>projectPublic(tx,member,doc.key,doc));
  const saved={...doc,releaseKey};ds.update('private_prompts',{key:doc.key},{$set:saved});
  return {ok:true,prompt:ownSummary(saved)};
}
export function withdrawPrompt(input, env, ctx) {
  if(!requireMember(ctx))return {ok:false,error:'user_required'};
  const ds=env.holm.app.member.ds, old=ds.findOne('private_prompts',{key:input.id});if(!old)return {ok:false,error:'not_found'};
  if(input.expectedRevision&&input.expectedRevision!==old.revision)return {ok:false,error:'stale_revision',currentRevision:old.revision};
  if(old.releaseKey)env.holm.app.ds.transaction(tx=>withdrawPublic(tx,old.releaseKey));
  const doc={...old,isPrivate:true,audience:null,revision:old.revision+1,updatedAt:now()};ds.update('private_prompts',{key:doc.key},{$set:doc});
  return {ok:true,prompt:ownSummary(doc)};
}

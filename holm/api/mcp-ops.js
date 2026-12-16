import {botSchema,teamSchema} from './bot-validation.js';

const clampLimit=(value,max=25,def=10)=>Number.isInteger(value)?Math.min(Math.max(value,1),max):def;
const clean=(value,max=Infinity)=>String(value??'').trim().slice(0,max);
const text=value=>String(value??'').toLowerCase().trim();
const now=()=>new Date().toISOString();
const uuid=prefix=>prefix+crypto.randomUUID().replace(/-/g,'');
function promptSummary(row){const {key,title,description,excerpt,author,authorAvatar,categoryId,tagIds,date,type}=row, promptType=type||'TEXT';return {id:key,title,description,excerpt,author,authorAvatar:authorAvatar||null,categoryId,tagIds,date,type:promptType,kind:promptType,url:'/prompts/'+key};}
function botSummary(row){const {key,title,name,description,author,authorAvatar,platforms,categoryId,tagIds,icon,color,computerRequirements}=row;return {id:key,title:title||name,description,author,authorAvatar:authorAvatar||null,platforms,categoryId,tagIds,icon,color,computerRequirements,url:'/bots/'+key};}
function ownSummary(doc){return {id:doc.key,publicId:doc.releaseKey||null,title:doc.title,description:doc.description||'',type:doc.type||'TEXT',kind:doc.type||'TEXT',isPrivate:doc.isPrivate,revision:doc.revision,version:doc.version,updatedAt:doc.updatedAt,url:'/prompts/'+(doc.isPrivate?doc.key:doc.releaseKey)};}
function bodyFields(input, old={}){
  const title=input.title===undefined?old.title:clean(input.title,200), content=input.content===undefined?old.content:clean(input.content,32768), description=input.description===undefined?(old.description||''):clean(input.description,500);
  if(!title||!content)return null;
  return {title,content,description};
}
function projectPublic(tx, member, draftKey, doc){
  let releaseKey=doc.releaseKey;
  if(!releaseKey)releaseKey=uuid('pub');
  const row=tx.findOne('published_index',{key:releaseKey}), body=tx.findOne('published_bodies',{key:releaseKey}), fence=tx.findOne('publication_fences',{key:releaseKey});
  const projection={key:releaseKey,audience:'web',title:doc.title,description:doc.description||'',excerpt:doc.content.replace(/\s+/g,' ').slice(0,140),author:member.name||'Member',authorAvatar:member.picture||null,categoryId:doc.categoryId||'',tagIds:doc.tagIds||[],type:doc.type||'TEXT',kind:doc.type||'TEXT',date:row?.date||now()};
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
const slug=s=>clean(s).toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,64)||'team';
function botOwnSummary(row){return {...botSummary(row), isPrivate:!!row.isPrivate, revision:row.revision||1, slug:row.slug||null};}
function teamSummary(row){return {id:row.key,slug:row.slug,title:row.title,description:row.description||'',author:row.author,authorAvatar:row.authorAvatar||null,memberCount:row.memberCount||row.members?.length||0,categoryId:row.categoryId||null,tagIds:row.tagIds||[],revision:row.revision||1,url:'/bots/teams/'+row.slug};}
function botStore(env,key){return key?.startsWith('hid')?env.holm.app.member.ds:env.holm.app.ds;}
function botBody(ds,key){return ds.findOne('authored_bots_body',{key})?.value;}
function teamBody(ds,key){return ds.findOne('authored_teams_body',{key})?.value;}
function put(tx,table,old,record){old?tx.update(table,{id:old.id},{$set:record}):tx.insert(table,record);}
function normalizeBotInput(input, oldInput={}){return botSchema.safeParse({
  title: input.title ?? oldInput.title,
  description: input.description ?? oldInput.description ?? '',
  content: input.content ?? oldInput.content,
  isPrivate: input.isPrivate ?? oldInput.isPrivate ?? false,
  botPlatforms: input.botPlatforms ?? oldInput.botPlatforms ?? ['GROK_BOT'],
  botIcon: input.botIcon ?? oldInput.botIcon ?? null,
  botColor: input.botColor ?? oldInput.botColor ?? null,
  computerRequirements: input.computerRequirements ?? oldInput.computerRequirements ?? [],
  installUrl: input.installUrl ?? oldInput.installUrl ?? '',
  botConfig: input.botConfig ?? oldInput.botConfig ?? {routines:[],skills:[],connectors:[]},
  categoryId: input.categoryId ?? oldInput.categoryId ?? null,
  tagIds: input.tagIds ?? oldInput.tagIds ?? [],
  type:'BOT'
});}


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
  const body=botBody(ds,id);
  return {found:true, bot:{...botSummary(row), content:body?.content??'', config:body?.config??null}};
}
export function listMyBots(input, env, ctx) {
  const member=requireMember(ctx);if(!member)return {ok:false,error:'user_required'};
  const limit=clampLimit(input.limit,50,20), pub=env.holm.app.ds.find('authored_bots',{owner:member.id},{limit,order:'desc'}), priv=env.holm.app.member.ds.find('authored_bots',{}, {limit,order:'desc'});
  return {ok:true,bots:[...pub,...priv].slice(0,limit).map(botOwnSummary)};
}
export function getMyBot({id}, env, ctx) {
  const member=requireMember(ctx);if(!member)return {ok:false,error:'user_required'};
  const ds=botStore(env,id), row=ds.findOne('authored_bots',{key:id});
  if(!row||row.owner!==member.id)return {ok:false,error:'not_found'};
  const body=botBody(ds,id);
  return {ok:true,bot:{...botOwnSummary(row),content:body?.content??'',config:body?.config??null,input:body?.input??null}};
}
export function createBot(input, env, ctx) {
  const member=requireMember(ctx);if(!member)return {ok:false,error:'user_required'};
  const parsed=normalizeBotInput(input);if(!parsed.success)return {ok:false,error:'validation_error',message:parsed.error.issues[0].message};
  const v=parsed.data, privateRealm=v.isPrivate, ds=privateRealm?env.holm.app.member.ds:env.holm.app.ds;
  const id=(privateRealm?'hid':'bot')+crypto.randomUUID().replace(/-/g,''), t=now(), base=slug(v.title);
  const row={key:id,slug:base,title:v.title,name:v.title,description:v.description||'',owner:member.id,author:member.name||'Member',authorAvatar:member.picture||null,receipt:'mcp',revision:1,platforms:v.botPlatforms,categoryId:v.categoryId||null,tagIds:v.tagIds||[],routineTypes:v.botConfig.routines.map(r=>r.type),icon:v.botIcon||null,color:v.botColor||null,computerRequirements:v.computerRequirements,isPrivate:v.isPrivate,updatedAt:t};
  ds.transaction(tx=>{if(tx.count('authored_bots',{})>=64)throw Error('directory_limit');tx.insert('authored_bots',row);tx.insert('authored_bots_body',{key:id,value:{input:v,content:v.content,config:v.botConfig}});});
  return {ok:true,bot:botOwnSummary(row)};
}
export function updateBot(input, env, ctx) {
  const member=requireMember(ctx);if(!member)return {ok:false,error:'user_required'};
  const ds=botStore(env,input.id), old=ds.findOne('authored_bots',{key:input.id});if(!old||old.owner!==member.id)return {ok:false,error:'not_found'};
  if(input.expectedRevision&&input.expectedRevision!==old.revision)return {ok:false,error:'stale_revision',currentRevision:old.revision};
  const oldBody=botBody(ds,input.id), parsed=normalizeBotInput(input,oldBody?.input||{});if(!parsed.success)return {ok:false,error:'validation_error',message:parsed.error.issues[0].message};
  const v=parsed.data;if(!!old.isPrivate!==!!v.isPrivate)return {ok:false,error:'visibility_change_not_supported'};
  const row={...old,title:v.title,name:v.title,description:v.description||'',author:member.name||old.author||'Member',authorAvatar:member.picture||null,platforms:v.botPlatforms,categoryId:v.categoryId||null,tagIds:v.tagIds||[],routineTypes:v.botConfig.routines.map(r=>r.type),icon:v.botIcon||null,color:v.botColor||null,computerRequirements:v.computerRequirements,revision:(old.revision||1)+1,updatedAt:now()};
  ds.transaction(tx=>{tx.update('authored_bots',{key:input.id},{$set:row});put(tx,'authored_bots_body',tx.findOne('authored_bots_body',{key:input.id}),{key:input.id,value:{input:v,content:v.content,config:v.botConfig}});});
  return {ok:true,bot:botOwnSummary(row)};
}
export function deleteBot({id}, env, ctx) {
  const member=requireMember(ctx);if(!member)return {ok:false,error:'user_required'};
  const ds=botStore(env,id), old=ds.findOne('authored_bots',{key:id});
  if(!old)return {ok:true,deleted:false,id};
  if(old.owner!==member.id)return {ok:false,error:'not_found'};
  if(id.startsWith('bot')){
    const refs=env.holm.app.ds.find('authored_teams',{}, {limit:64}).filter(team=>(team.members||teamBody(env.holm.app.ds,team.key)?.input?.members||[]).some(m=>m.botId===id));
    if(refs.length)return {ok:false,error:'bot_in_use',message:'Delete teams that reference this bot before deleting the bot.',teams:refs.map(teamSummary)};
  }
  ds.transaction(tx=>{tx.delete('authored_bots',{key:id});const body=tx.findOne('authored_bots_body',{key:id});if(body)tx.delete('authored_bots_body',{id:body.id});});
  return {ok:true,deleted:true,id};
}

export function searchTeams(input, env) {
  const ds=env.holm.app.ds, q=text(input.query), limit=clampLimit(input.limit);
  let rows=ds.find('authored_teams',{}, {limit:64,order:'desc'});
  if(q)rows=rows.filter(row=>text([row.title,row.description,row.author].join(' ')).includes(q));
  return {results:rows.slice(0,limit).map(teamSummary), total:rows.length, note:'Search covers public local bot teams stored on this Holm installation.'};
}
export function getTeam({slug}, env) {
  const ds=env.holm.app.ds, row=ds.findOne('authored_teams',{slug});
  if(!row)return {found:false,error:'not_found'};
  const body=teamBody(ds,row.key);
  return {found:true,team:{...teamSummary(row),members:row.members||body?.input?.members||[],links:row.links||body?.input?.links||[],input:body?.input??null}};
}
export function listMyTeams(input, env, ctx) {
  const member=requireMember(ctx);if(!member)return {ok:false,error:'user_required'};
  const rows=env.holm.app.ds.find('authored_teams',{owner:member.id},{limit:clampLimit(input.limit,50,20),order:'desc'});
  return {ok:true,teams:rows.map(teamSummary)};
}
export function getMyTeam({slug}, env, ctx) {
  const member=requireMember(ctx);if(!member)return {ok:false,error:'user_required'};
  const row=env.holm.app.ds.findOne('authored_teams',{slug});if(!row||row.owner!==member.id)return {ok:false,error:'not_found'};
  const body=teamBody(env.holm.app.ds,row.key);
  return {ok:true,team:{...teamSummary(row),members:row.members||body?.input?.members||[],links:row.links||body?.input?.links||[],input:body?.input??null}};
}
function saveTeam(input, env, ctx, existing=null) {
  const member=requireMember(ctx);if(!member)return {ok:false,error:'user_required'};
  const parsed=teamSchema.safeParse({...existing?.input,...input});if(!parsed.success)return {ok:false,error:'validation_error',message:parsed.error.issues[0].message};
  const v=parsed.data, ds=env.holm.app.ds;
  const missing=v.members.find(m=>!ds.findOne('authored_bots',{key:m.botId}));if(missing)return {ok:false,error:'invalid_bot',message:'Team members must be public local bots created on this installation'};
  if(existing?.row&&input.expectedRevision&&input.expectedRevision!==existing.row.revision)return {ok:false,error:'stale_revision',currentRevision:existing.row.revision};
  let target=existing?.row?.key, teamSlug=existing?.row?.slug||slug(v.title);
  const result=ds.transaction(tx=>{
    if(!target){let base=teamSlug, i=2;while(tx.findOne('authored_teams',{key:teamSlug}))teamSlug=base+'-'+i++;target=teamSlug;if(tx.count('authored_teams',{})>=64)throw Error('directory_limit');}
    const row={key:target,slug:teamSlug,title:v.title,name:v.title,description:v.description||'',owner:member.id,author:member.name||'Member',authorAvatar:member.picture||null,receipt:'mcp',revision:(existing?.row?.revision||0)+1,memberCount:v.members.length,members:v.members,links:v.links,categoryId:v.categoryId||null,tagIds:v.tagIds||[]};
    put(tx,'authored_teams',existing?.row,row);put(tx,'authored_teams_body',tx.findOne('authored_teams_body',{key:target}),{key:target,value:{input:v}});
    return row;
  });
  return {ok:true,team:teamSummary(result)};
}
export function createTeam(input, env, ctx) {return saveTeam(input,env,ctx);}
export function updateTeam(input, env, ctx) {
  const member=requireMember(ctx);if(!member)return {ok:false,error:'user_required'};
  const row=env.holm.app.ds.findOne('authored_teams',{slug:input.slug});if(!row||row.owner!==member.id)return {ok:false,error:'not_found'};
  return saveTeam(input,env,ctx,{row,input:teamBody(env.holm.app.ds,row.key)?.input||{}});
}
export function deleteTeam({slug}, env, ctx) {
  const member=requireMember(ctx);if(!member)return {ok:false,error:'user_required'};
  const row=env.holm.app.ds.findOne('authored_teams',{slug});
  if(!row)return {ok:true,deleted:false,slug};
  if(row.owner!==member.id)return {ok:false,error:'not_found'};
  env.holm.app.ds.transaction(tx=>{tx.delete('authored_teams',{id:row.id});const body=tx.findOne('authored_teams_body',{key:row.key});if(body)tx.delete('authored_teams_body',{id:body.id});});
  return {ok:true,deleted:true,slug,id:row.key};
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
function createTypedPrompt(input, env, ctx, type='TEXT') {
  const member=requireMember(ctx);if(!member)return {ok:false,error:'user_required'};
  const fields=bodyFields(input);if(!fields)return {ok:false,error:type==='SKILL'?'invalid_skill':'invalid_prompt'};
  const t=now(), key=uuid('pvt'), publish=input.publish===true;
  let doc={...fields,categoryId:'',tagIds:[],requiresMediaUpload:false,requiredMediaType:'IMAGE',requiredMediaCount:1,bestWithModels:[],bestWithMCP:[],workflowLink:'',isPrivate:!publish,type,audience:publish?'web':null,key,version:1,revision:1,updatedAt:t,releaseKey:null,createdAt:t};
  env.holm.app.member.ds.transaction(tx=>{tx.insert('private_prompts',doc);tx.insert('private_prompt_versions',{key,version:1,content:doc.content,createdAt:t,changeNote:'Initial version'});});
  if(publish){const releaseKey=env.holm.app.ds.transaction(tx=>projectPublic(tx,member,key,doc));doc={...doc,releaseKey};env.holm.app.member.ds.update('private_prompts',{key},{$set:{releaseKey,isPrivate:false,audience:'web'}});}
  return {ok:true,[type==='SKILL'?'skill':'prompt']:ownSummary(doc)};
}
export function createPrompt(input, env, ctx) {return createTypedPrompt(input,env,ctx,'TEXT');}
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

export function searchSkills(input, env) {
  const ds=env.holm.app.ds, q=text(input.query), limit=clampLimit(input.limit);
  let rows=ds.find('published_index',{audience:'web',type:'SKILL'},{limit:64,order:'desc'});
  if(q)rows=rows.filter(row=>text([row.title,row.description,row.excerpt,row.author].join(' ')).includes(q));
  return {results:rows.slice(0,limit).map(promptSummary), total:rows.length, note:'Search covers public skills published on this Holm installation.'};
}
export function getSkill({id}, env) {
  const ds=env.holm.app.ds, row=ds.findOne('published_index',{key:id,audience:'web',type:'SKILL'}), body=row&&ds.findOne('published_bodies',{key:id});
  if(!row||!body)return {found:false,error:'not_found'};
  return {found:true,skill:{...promptSummary(row),content:body.content}};
}
export function listMySkills(input, env, ctx) {
  if(!requireMember(ctx))return {ok:false,error:'user_required'};
  const rows=env.holm.app.member.ds.find('private_prompts',{type:'SKILL'}, {limit:clampLimit(input.limit,50,20),order:'desc'});
  return {ok:true,skills:rows.map(ownSummary)};
}
export function getMySkill({id}, env, ctx) {
  if(!requireMember(ctx))return {ok:false,error:'user_required'};
  const doc=env.holm.app.member.ds.findOne('private_prompts',{key:id,type:'SKILL'});
  return doc?{ok:true,skill:{...ownSummary(doc),content:doc.content}}:{ok:false,error:'not_found'};
}
export function createSkill(input, env, ctx) {return createTypedPrompt(input,env,ctx,'SKILL');}
export function updateSkill(input, env, ctx) {
  const before=env.holm.app.member.ds.findOne('private_prompts',{key:input.id,type:'SKILL'});
  if(!before)return {ok:false,error:'not_found'};
  const result=updatePrompt(input,env,ctx);
  if(!result.ok)return result;
  const doc=env.holm.app.member.ds.findOne('private_prompts',{key:input.id,type:'SKILL'});
  return {ok:true,skill:ownSummary(doc)};
}
export function deleteSkill(input, env, ctx) {
  const doc=env.holm.app.member.ds.findOne('private_prompts',{key:input.id,type:'SKILL'});
  if(!doc)return {ok:false,error:'not_found'};
  const result=deletePrompt(input,env,ctx);
  return result.ok?{ok:true,deleted:true,id:input.id}:result;
}
export function publishSkill(input, env, ctx) {
  const doc=env.holm.app.member.ds.findOne('private_prompts',{key:input.id,type:'SKILL'});
  if(!doc)return {ok:false,error:'not_found'};
  const result=publishPrompt(input,env,ctx);
  return result.ok?{ok:true,skill:result.prompt}:result;
}
export function withdrawSkill(input, env, ctx) {
  const doc=env.holm.app.member.ds.findOne('private_prompts',{key:input.id,type:'SKILL'});
  if(!doc)return {ok:false,error:'not_found'};
  const result=withdrawPrompt(input,env,ctx);
  return result.ok?{ok:true,skill:result.prompt}:result;
}

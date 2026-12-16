// All team members in this milestone are public local bots. A private bot's record,
// summary and idempotency receipt live only in its author's member realm.
import {botSchema,teamSchema} from './bot-validation.js';
const reply=(value,status=200)=>Response.json(value,{status,headers:{'Cache-Control':'private, no-store',Vary:'Cookie, Authorization'}});
const fail=(error,status,message=error)=>reply({error,message},status);
const MAX=64, SIZE=48*1024;
const slug=s=>s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,64)||'team';
const botId=/^(?:bot|hid)[a-f0-9]{32}$/;
function summary(row){const {id,owner,receipt,...fields}=row;return {...fields,id:row.key};}
function body(ds,table,key){return ds.findOne(table+'_body',{key})?.value;}
function update(tx,table,old,record){if(old)tx.update(table,{id:old.id},{$set:record});else tx.insert(table,record);}
function listing(ds,table){return ds.find(table,{}, {limit:MAX,order:'desc'}).map(summary);}
export async function botAuthoring(req,h,path){
 const u=new URL(req.url),m=h.auth.isLoggedIn()?h.auth.getMember():null;
 const match=path.match(/^\/api\/bots(\/teams)?(?:\/([a-z0-9-]{1,100}))?$/);if(!match)return fail('not_found',404);
 const team=!!match[1],key=match[2],table=team?'authored_teams':'authored_bots';
 if(key&&!team&&!botId.test(key))return fail('not_found',404);
 if(req.method==='GET'){
  if(!key){
   const query=(u.searchParams.get('q')||'').toLowerCase().trim(),limit=Number(u.searchParams.get('limit')??MAX);
   if(!Number.isInteger(limit)||limit<1)return fail('invalid_limit',400);
   let rows=listing(h.app.ds,table);if(!team&&u.searchParams.get('mine')==='1'&&m)rows.push(...listing(h.app.member.ds,table));
   // Old local records predate graph projections; their canonical body still has the links.
   if(team)for(const r of rows){if(!r.members){const v=body(h.app.ds,table,r.key)?.input;r.members=v?.members||[];r.links=v?.links||[];r.categoryId=v?.categoryId;r.tagIds=v?.tagIds;}}
   const found=rows.filter(r=>(r.title+' '+r.description).toLowerCase().includes(query));return reply({total:found.length,[team?'teams':'bots']:found.slice(0,Math.min(limit,MAX*2))});
  }
  if(!team&&key.startsWith('hid')&&!m)return fail('not_found',404);
  const ds=!team&&key.startsWith('hid')?h.app.member.ds:h.app.ds,row=ds.findOne(table,{key});if(!row)return fail('not_found',404);
  const value=body(ds,table,key);if(!value)return fail('not_found',404);
  if(team){
   value.members=value.input.members.map(member=>{
    const bot=ds.findOne('authored_bots',{key:member.botId});
    return bot?{...member,id:bot.key,name:bot.title,title:bot.title,icon:bot.icon,color:bot.color,computerRequirements:bot.computerRequirements,botSummary:summary(bot)}:null;
   }).filter(Boolean);
   const visible=new Set(value.members.map(b=>b.id));value.links=value.input.links.filter(l=>visible.has(l.fromBotId)&&visible.has(l.toBotId));
  }
  return reply({...summary(row),...value,canEdit:!!m&&row.owner===m.id});
 }
 if(!m)return fail('unauthorized',401);
 if(req.headers.get('Origin')!==u.origin||req.headers.get('X-Member')!==m.id)return fail('session_changed',403);
 if(req.method!==(key?(team?'PUT':'PATCH'):'POST'))return fail('method_not_allowed',405);
 if(req.headers.get('Content-Type')?.split(';')[0]!=='application/json')return fail('json_required',415);
 if(Number(req.headers.get('Content-Length'))>SIZE)return fail('too_large',413);
 const bytes=await req.arrayBuffer();if(bytes.byteLength>SIZE)return fail('too_large',413);
 let input;try{input=JSON.parse(new TextDecoder().decode(bytes));}catch{return fail('invalid_json',400);}
 const parsed=(team?teamSchema:botSchema).safeParse(input);if(!parsed.success)return fail('validation_error',400,parsed.error.issues[0].message);
 const v=parsed.data,terms=h.private.readJSON('bot-terms.json');
 if(v.categoryId&&!terms.categories.includes(v.categoryId))return fail('invalid_category',400);
 if(v.tagIds.some(id=>!terms.tags.includes(id)))return fail('invalid_tags',400);
 const receipt=req.headers.get('Idempotency-Key'),revision=Number(req.headers.get('If-Match'));
 if(!key&&!/^[a-f0-9-]{36}$/.test(receipt||''))return fail('create_key_required',400);
 if(key&&(!Number.isSafeInteger(revision)||revision<1))return fail('expected_revision_required',428);
 const privateRealm=!team&&(key?key.startsWith('hid'):v.isPrivate),ds=privateRealm?h.app.member.ds:h.app.ds;
 const result=ds.transaction(tx=>{
  const reply=(data,status=200)=>({data,status}),fail=(error,status,message=error)=>reply({error,message},status);
  const old=key?tx.findOne(table,{key}):null;
  if(key&&!old)return fail('not_found',404);
  if(old&&old.owner!==m.id)return fail('forbidden',403);
  if(key&&!team&&privateRealm!==v.isPrivate)return fail('visibility_change_not_supported',409,'Changing visibility after creation is not supported yet.');
  if(old&&old.revision!==revision)return fail('stale_revision',409,'This record changed. Reopen it before editing.');
  if(!old){const prev=tx.findOne(table,{owner:m.id,receipt});if(prev){const previous=body(tx,table,prev.key);return JSON.stringify(previous?.input)===JSON.stringify(v)?reply({id:prev.key,slug:prev.slug}):fail('create_key_reused',409);}
   if(tx.count(table,{})>=MAX)return fail('directory_limit',409,'This directory has reached its current capacity.');}
  if(team){for(const member of v.members){if(!tx.findOne('authored_bots',{key:member.botId}))return fail('invalid_bots',400);}}
  const window=Math.floor(Date.now()/60000),budget=tx.findOne('bot_write_budgets',{owner:m.id}),used=budget?.window===window?budget.used:0;
  if(used>=30)return fail('rate_limit',429);
  update(tx,'bot_write_budgets',budget,{owner:m.id,window,used:used+1});
  const uid=crypto.randomUUID().replace(/-/g,''),base=slug(v.title);let target=old?.key;
  if(!target){if(team){target=base==='new'?'new-team':base;const initial=target;let i=2;while(tx.findOne(table,{key:target}))target=initial+'-'+i++;}else target=(privateRealm?'hid':'bot')+uid;}
  const row={key:target,slug:team?target:old?.slug||base,title:v.title,name:v.title,description:v.description||'',owner:m.id,author:m.name||'Member',authorAvatar:m.picture||null,receipt:old?.receipt||receipt,revision:(old?.revision||0)+1,
   ...(team?{memberCount:v.members.length,members:v.members,links:v.links,categoryId:v.categoryId||null,tagIds:v.tagIds}:{platforms:v.botPlatforms,categoryId:v.categoryId||null,tagIds:v.tagIds,routineTypes:v.botConfig.routines.map(r=>r.type),icon:v.botIcon||null,color:v.botColor||null,computerRequirements:v.computerRequirements,isPrivate:v.isPrivate})};
  update(tx,table,old,row);update(tx,table+'_body',tx.findOne(table+'_body',{key:target}),{key:target,value:{input:v,...(team?{}:{content:v.content,config:v.botConfig})}});
  return reply({id:target,slug:row.slug},old?200:201);
 });
 return reply(result.data,result.status);
}

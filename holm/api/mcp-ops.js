const clampLimit=value=>Number.isInteger(value)?Math.min(Math.max(value,1),25):10;
const text=value=>String(value??'').toLowerCase().trim();
function promptSummary(row){const {key,title,description,excerpt,author,categoryId,tagIds,date}=row;return {id:key,title,description,excerpt,author,categoryId,tagIds,date,type:'TEXT',url:'/prompts/'+key};}
function botSummary(row){const {key,title,name,description,author,platforms,categoryId,tagIds,icon,color,computerRequirements}=row;return {id:key,title:title||name,description,author,platforms,categoryId,tagIds,icon,color,computerRequirements,url:'/bots/'+key};}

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

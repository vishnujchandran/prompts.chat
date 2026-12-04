import {applyVisibility} from './publication.js';
// Authoritative documents and all historical versions stay in member storage.
const docs='private_prompts', history='private_prompt_versions';
const reply=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'private, no-store','Vary':'Cookie, Authorization','X-Content-Type-Options':'nosniff'}});
const fail=(message,status)=>reply({error:message},status);
const keyRe=/^pvt[a-f0-9]{32}$/;
const str=(s,max)=>typeof s==='string'&&s.length<=max;
const list=(v,n,max)=>Array.isArray(v)&&v.length<=n&&v.every(x=>str(x,max));
function fields(b){
  if(!b||typeof b.isPrivate!=='boolean'||b.type!=='TEXT'||b.structuredFormat||b.mediaUrl||b.contributorIds?.length||!str(b.title,200)||!b.title.trim()||!str(b.content,32768)||!b.content.trim())return null;
  const {description='',categoryId='',tagIds=[],requiresMediaUpload=false,requiredMediaType='IMAGE',requiredMediaCount=1,bestWithModels=[],bestWithMCP=[],workflowLink=''}=b;
  if(!str(description,500)||!str(categoryId,100)||!list(tagIds,50,100)||!list(bestWithModels,3,100)||!Array.isArray(bestWithMCP)||bestWithMCP.length>12||!bestWithMCP.every(x=>x&&str(x.command,240)&&list(x.tools??[],24,100))||typeof requiresMediaUpload!=='boolean'||!['IMAGE','VIDEO','DOCUMENT'].includes(requiredMediaType)||!Number.isInteger(requiredMediaCount)||requiredMediaCount<1||requiredMediaCount>10||!str(workflowLink,1024)||(workflowLink&&!/^https?:\/\//i.test(workflowLink)))return null;
  return {title:b.title,content:b.content,description,categoryId,tagIds,requiresMediaUpload,requiredMediaType,requiredMediaCount,bestWithModels,bestWithMCP:bestWithMCP.map(x=>({command:x.command,tools:x.tools??[]})),workflowLink,isPrivate:b.isPrivate,type:'TEXT'};
}
export async function privatePrompts(req,h){
  const u=new URL(req.url),m=h.auth.getMember();
  if(!m||!h.auth.isLoggedIn())return fail('unauthorized',401);
  if(req.headers.get('X-Member')!==m.id)return fail('session_changed',403);
  const listOwn=u.pathname==='/api/me/prompts';
  if(listOwn&&req.method!=='GET')return fail('method_not_allowed',405);
  const route=(listOwn?'/api/prompts':u.pathname).match(/^\/api\/prompts(?:\/(pvt[a-f0-9]{32})(\/versions)?)?$/);
  if(!route)return fail('not_found',404);
  const [,key,versions]=route, ds=h.app.member.ds;
  if(req.method==='GET'){
    const page=Number(u.searchParams.get('page')||1);if(!Number.isInteger(page)||page<1||page>10000)return fail('bad_page',400);
    if(!key&&!listOwn)return fail('not_found',404);
    if(listOwn){const rows=ds.find(docs,{}, {limit:11,offset:(page-1)*10,order:'desc'});return reply({prompts:rows.slice(0,10).map(x=>({id:x.key,title:x.title})),more:rows.length>10});}
    const doc=ds.findOne(docs,{key});if(!doc)return fail('not_found',404);
    if(!versions){const release=doc.releaseKey&&h.app.ds.findOne('published_index',{key:doc.releaseKey});return reply({...doc,id:doc.key,isPrivate:!release,published:!!release,visibilityNeedsReview:(!doc.isPrivate)!==!!release});}
    const rows=ds.find(history,{key},{limit:6,offset:(page-1)*5,order:'desc'});
    return reply({versions:rows.slice(0,5).map(x=>({version:x.version,content:x.content,createdAt:x.createdAt,changeNote:x.changeNote})),more:rows.length>5});
  }
  const create=!key&&req.method==='POST';if(!create&&(!key||versions||req.method!=='PATCH'))return fail('method_not_allowed',405);
  if(req.headers.get('Origin')!==u.origin)return fail('origin',403);
  if(req.headers.get('Content-Type')?.split(';')[0]!=='application/json')return fail('json_required',415);
  if(Number(req.headers.get('Content-Length'))>65536)return fail('too_large',413);
  const bytes=await req.arrayBuffer();if(bytes.byteLength>65536)return fail('too_large',413);
  let data;try{data=fields(JSON.parse(new TextDecoder().decode(bytes)))}catch{return fail('invalid_input',400)}
  if(!data)return fail('invalid_private_text_prompt',400);
  if(!data.isPrivate && req.headers.get('X-Publish')!=='web')return fail('explicit_publication_required',400);
  const id=key||req.headers.get('Idempotency-Key'),expected=Number(req.headers.get('If-Match'));
  if(!keyRe.test(id||''))return fail('missing_create_key',400);
  if(!create&&!(Number.isSafeInteger(expected)&&expected>0))return fail('expected_revision_required',428);
  const now=new Date().toISOString(),freshKey=!data.isPrivate?'pub'+crypto.randomUUID().replace(/-/g,''):null;
  // Revoke BEFORE saving new private text. Even if the following member transaction
  // fails, the old public URL cannot keep serving a withdrawn revision.
  if(!create && data.isPrivate){
    const prev=ds.findOne(docs,{key:id});
    if(prev?.releaseKey && prev.revision===expected){
      const barrier=applyVisibility(h.app.ds,m,id,{releaseKey:prev.releaseKey,revision:expected,isPrivate:true});
      if(!barrier.ok)return fail(barrier.error,barrier.status);
    }
  }
  const result=ds.transaction(tx=>{
    const old=tx.findOne(docs,{key:id});
    if(create&&old){
      // A lost response can be retried; never report success for different unsaved edits.
      const same=old.revision===1&&Object.keys(data).every(k=>JSON.stringify(data[k])===JSON.stringify(old[k]));
      return same?{status:200,doc:old}:{status:409,data:{error:'create_key_reused'}};
    }
    if(!create&&!old)return {status:404,data:{error:'not_found'}};
    if(!create&&old.revision!==expected){
      // Completing an interrupted save is safe only for the identical next revision.
      if(old.revision===expected+1 && Object.keys(data).every(k=>JSON.stringify(data[k])===JSON.stringify(old[k])))return {status:200,doc:old};
      return {status:409,data:{error:'stale_revision'}};
    }
    const changed=!old||data.content!==old.content,version=(old?.version||0)+(changed?1:0),revision=(old?.revision||0)+1;
    const audience=old?.releaseKey?(old.audience||'legacy'):(!data.isPrivate?'web':null);
    const doc={...data,audience,key:id,version,revision,updatedAt:now,releaseKey:old?.releaseKey||freshKey};
    if(create)tx.insert(docs,{...doc,createdAt:now});else tx.update(docs,{id:old.id},{$set:doc});
    if(changed)tx.insert(history,{key:id,version,content:data.content,createdAt:now,changeNote:create?'Initial version':'Content updated'});
    return {status:200,doc};
  });
  if(!result.doc)return reply(result.data,result.status);
  const doc=result.doc;
  const sync=applyVisibility(h.app.ds,m,id,doc);
  if(!sync.ok)return fail(sync.error,sync.status);
  return reply({id:doc.isPrivate?id:doc.releaseKey,version:doc.version,revision:doc.revision});
}

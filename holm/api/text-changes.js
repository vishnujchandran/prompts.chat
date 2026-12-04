import {projectVisibility} from './publication.js';

const list='text_changes', bodies='text_change_bodies', decisions='text_review_decisions';
const MAX_CHANGES=16, MAX_BYTES=65536;
const headers={'Cache-Control':'private, no-store',Vary:'Cookie, Authorization','X-Content-Type-Options':'nosniff'};
const ok=(data,status=200)=>({data,status}), fail=(message,status)=>ok({message},status);
const hidden=()=>fail('Prompt or change request not found.',404);
const respond=result=>Response.json(result.data,{status:result.status,headers});
const text=(x,max)=>typeof x==='string'&&x.length<=max;
function current(ds,pub){
 const row=ds.findOne('published_index',{key:pub});
 if(row?.audience!=='web')return null;
 const fence=ds.findOne('publication_fences',{key:pub});
 return fence&&{row,fence};
}
function summary(r){return {id:r.change,status:r.status,originalTitle:r.originalTitle,proposedTitle:r.proposedTitle,reason:r.reason,createdAt:r.createdAt,reviewNote:r.reviewNote||null,author:{name:r.authorName,username:r.authorName,avatar:null}};}
export async function textChanges(req,h,path){
 const match=path.match(/^\/api\/prompts\/(pub[a-f0-9]{32})\/changes(?:\/(cr[a-f0-9]{32}))?$/);
 if(!match)return respond(hidden());
 const [,pub,change]=match,ds=h.app.ds,m=h.auth.isLoggedIn()?h.auth.getMember():null;
 if(req.method==='GET')return respond(ds.transaction(tx=>{
   const live=current(tx,pub);if(!live)return hidden();
   if(!change)return ok({changes:tx.find(list,{pub},{limit:MAX_CHANGES,order:'desc'}).map(summary)});
   const row=tx.findOne(list,{pub,change});if(!row)return hidden();
   const body=tx.findOne(bodies,{change});if(!body)return hidden();
   return ok({...summary(row),originalContent:body.originalContent,proposedContent:body.proposedContent,promptTitle:live.row.title,canReview:!!m&&live.fence.owner===m.id,stale:live.fence.revision!==row.base});
 }));
 if(!m)return respond(fail('Sign in required.',401));
 if(req.headers.get('Origin')!==new URL(req.url).origin||req.headers.get('X-Member')!==m.id)return respond(fail('Session changed.',403));
 if(req.method!==(change?'PATCH':'POST'))return respond(fail('Method not allowed.',405));
 if(req.headers.get('Content-Type')?.split(';')[0]!=='application/json')return respond(fail('Expected JSON.',415));
 if(Number(req.headers.get('Content-Length'))>MAX_BYTES)return respond(fail('Request too large.',413));
 const bytes=await req.arrayBuffer();if(bytes.byteLength>MAX_BYTES)return respond(fail('Request too large.',413));
 let data;try{data=JSON.parse(new TextDecoder().decode(bytes))}catch{return respond(fail('Invalid JSON.',400))}
 if(!data||typeof data!=='object'||Array.isArray(data))return respond(fail('Invalid request.',400));
 if(!change)return respond(ds.transaction(tx=>{
   const live=current(tx,pub);if(!live)return hidden();
   if(live.fence.owner===m.id)return fail('Edit your own prompt directly.',403);
   const base=Number(req.headers.get('If-Match')),receipt=req.headers.get('Idempotency-Key');
   if(!Number.isSafeInteger(base)||base<1)return fail('Missing base revision.',428);
   if(!/^[a-f0-9-]{36}$/.test(receipt||''))return fail('Missing create key.',400);
   const {proposedContent,proposedTitle=null,reason=''}=data;
   if(!text(proposedContent,32768)||!proposedContent.trim()||(proposedTitle!==null&&(!text(proposedTitle,200)||!proposedTitle.trim()))||!text(reason,1000))return fail('Invalid proposed text, title or reason.',400);
   const prior=tx.findOne(list,{pub,authorId:m.id,receipt});
   if(prior){const body=tx.findOne(bodies,{change:prior.change});return prior.base===base&&prior.reason===reason&&prior.proposedTitle===proposedTitle&&body?.proposedContent===proposedContent?ok({id:prior.change}):fail('Create key already used.',409);}
   if(base!==live.fence.revision)return fail('The prompt has changed. Reopen it to propose an edit.',409);
   const originalContent=tx.findOne('published_bodies',{key:pub})?.content;
   if(typeof originalContent!=='string')return hidden();
   if(proposedContent===originalContent&&(!proposedTitle||proposedTitle===live.row.title))return fail('There are no changes to propose.',400);
   if(tx.count(list,{pub})>=MAX_CHANGES||tx.count(list,{pub,authorId:m.id,status:'PENDING'})>=3)return fail('Change request limit reached.',429);
   const id='cr'+crypto.randomUUID().replace(/-/g,'');
   tx.insert(list,{pub,change:id,receipt,base,authorId:m.id,authorName:m.name||'Member',originalTitle:live.row.title,proposedTitle,reason,status:'PENDING',createdAt:new Date().toISOString()});
   tx.insert(bodies,{change:id,originalContent,proposedContent});return ok({id},201);
 }));
 const {status,reviewNote=''}=data;
 if(!['APPROVED','REJECTED'].includes(status)||!text(reviewNote,1000))return respond(fail('Invalid review.',400));
 const live=current(ds,pub);if(!live)return respond(hidden());
 if(live.fence.owner!==m.id)return respond(fail('Only the prompt owner can review this request.',403));
 const row=ds.findOne(list,{pub,change}),proposal=row&&ds.findOne(bodies,{change});if(!proposal)return respond(hidden());
 if(row.status!=='PENDING')return respond(row.status===status?ok({status}):fail('Already reviewed.',409));
 // The owner decision and version are atomic in the member realm. A receipt lets
 // the same decision finish an interrupted projection without adding a version twice.
 const member=h.app.member.ds,key=live.fence.draftKey;
 const decision=member.transaction(tx=>{
   const doc=tx.findOne('private_prompts',{key});if(!doc||doc.isPrivate||doc.releaseKey!==pub)return hidden();
   const prior=tx.findOne(decisions,{change});if(prior)return prior.status===status?ok({doc,note:prior.note}):fail('Already reviewed.',409);
   if(status==='APPROVED'&&(doc.revision!==row.base||live.fence.revision!==row.base))return fail('This prompt has changed. Review a new proposal instead.',409);
   const update=status==='APPROVED'?{title:row.proposedTitle||doc.title,content:proposal.proposedContent,version:doc.version+1,revision:doc.revision+1,updatedAt:new Date().toISOString()}:{};
   if(status==='APPROVED'){
     tx.update('private_prompts',{id:doc.id},{$set:update});
     tx.insert('private_prompt_versions',{key,version:update.version,title:update.title,content:update.content,createdAt:update.updatedAt,changeNote:'Accepted change request'});
   }
   tx.insert(decisions,{change,status,note:reviewNote});return ok({doc:{...doc,...update},note:reviewNote});
 });
 if(decision.status!==200)return respond(decision);
 return respond(ds.transaction(tx=>{
   const now=current(tx,pub),pending=tx.findOne(list,{pub,change});if(!now||!pending)return hidden();
   if(pending.status!=='PENDING')return pending.status===status?ok({status}):fail('Already reviewed.',409);
   if(status==='APPROVED'&&now.fence.revision===row.base){
     const doc=decision.data.doc;
     if(doc.revision!==row.base+1)return fail('A newer owner edit must finish saving before retrying.',409);
     const result=projectVisibility(tx,m,key,doc);if(!result.ok)return fail('Publication changed.',409);
   }
   tx.update(list,{id:pending.id},{$set:{status,reviewNote:decision.data.note}});return ok({status});
 }));
}

// Each release has a server-minted key and a monotonically increasing owner revision.
// The fence contains no title or body and survives withdrawal. Guests only see the
// currently committed index/body pair, never a member document or its version history.
const index='published_index', bodies='published_bodies', fences='publication_fences';
const LIMIT=500, PAGE=50;
const headers={'Cache-Control':'private, no-store',Vary:'Cookie, Authorization','X-Content-Type-Options':'nosniff'};
const json=(data,status=200)=>Response.json(data,{status,headers});
const put=(tx,table,row,data)=>row?tx.update(table,{id:row.id},{$set:data}):tx.insert(table,data);
export function applyVisibility(ds, member, draftKey, doc){
  if(!doc.releaseKey)return {ok:true};
  return ds.transaction(tx=>projectVisibility(tx,member,draftKey,doc));
}
// Called inside an existing shared-realm transaction when completing a review.
export function projectVisibility(tx,member,draftKey,doc){
    const key=doc.releaseKey;
    const fence=tx.findOne(fences,{key});
    if(fence && (fence.owner!==member.id || fence.draftKey!==draftKey || fence.revision>doc.revision))return {error:'superseded',status:409};
    const row=tx.findOne(index,{key}),body=tx.findOne(bodies,{key});
    if(doc.isPrivate){
      if(row){
        // Both review tables are scoped to this live publication. Removing them
        // in the withdrawal transaction also invalidates links after re-publication.
        for(const change of tx.find('text_changes',{pub:key},{limit:16})){
          tx.delete('text_change_bodies',{change:change.change});
          tx.delete('text_changes',{id:change.id});
        }
        tx.delete(index,{id:row.id});
      }
      if(body)tx.delete(bodies,{id:body.id});
    }else{
      // Equal-revision fence with no row = withdrawn. A delayed release must not reopen it.
      if(fence?.revision===doc.revision)return row?{ok:true}:{error:'superseded',status:409};
      if(!row && tx.count(index,{})>=LIMIT)return {error:'publication_limit',status:409};
      const metadata={audience:doc.audience==='web'?'web':'legacy',key,title:doc.title,description:doc.description,excerpt:doc.content.replace(/\s+/g,' ').slice(0,140),author:member.name||'Member',authorAvatar:member.picture||null,categoryId:doc.categoryId,tagIds:doc.tagIds,date:row?.date||new Date().toISOString()};
      put(tx,index,row,metadata);put(tx,bodies,body,{key,content:doc.content});
    }
    put(tx,fences,fence,{key,owner:member.id,draftKey,revision:doc.revision});
    return {ok:true};
}
function publicRow(row){const {key,title,description,excerpt,author,authorAvatar,categoryId,tagIds,date,type}=row;const promptType=type||'TEXT';return {id:key,title,description,excerpt,author,authorAvatar:authorAvatar||null,categoryId,tagIds,date,slug:'',type:promptType,kind:promptType};}
export function canReadPublication(h,key,legacy){
  const row=h.app.ds.findOne(index,{key});
  if(!row)return false;
  if(row.audience==='web'||legacy)return true;
  const m=h.auth.getMember();return !!(m&&h.auth.isLoggedIn()&&h.app.ds.findOne(fences,{key,owner:m.id}));
}
export function published(req,h,path,legacy=false){
  if(req.method!=='GET')return json({error:'method_not_allowed'},405);
  const ds=h.app.ds;
  if(path==='/api/published'){
    const page=Number(new URL(req.url).searchParams.get('page')||1);
    if(!Number.isInteger(page)||page<1||page>LIMIT/PAGE)return json({error:'bad_page'},400);
    const rows=ds.find(index,legacy?{}:{audience:'web'}, {limit:PAGE+1,offset:(page-1)*PAGE,order:'desc'});
    return json({rows:rows.slice(0,PAGE).map(publicRow),more:rows.length>PAGE && page<LIMIT/PAGE});
  }
  const key=path.match(/^\/api\/published\/(pub[a-f0-9]{32})$/)?.[1];
  if(!key)return json({error:'not_found'},404);
  // A proposal must bind to the same revision as the title and body Bob saw.
  const result=ds.transaction(tx=>{
    const row=tx.findOne(index,{key}),fence=row&&tx.findOne(fences,{key});
    if(!row||!fence)return null;
    const m=h.auth.getMember(),own=!!m&&m.id===fence.owner;
    if(row.audience!=='web'&&!legacy&&!own)return null;
    const body=tx.findOne(bodies,{key});if(!body)return null;
    return {...publicRow(row),content:body.content,...(row.audience==='web'?{reviewRevision:fence.revision}:{}),...(own?{editKey:fence.draftKey}:{})};
  });
  return result?json(result):json({error:'not_found'},404);
}

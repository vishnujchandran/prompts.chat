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
  const key=doc.releaseKey;
  return ds.transaction(tx=>{
    const fence=tx.findOne(fences,{key});
    if(fence && (fence.owner!==member.id || fence.draftKey!==draftKey || fence.revision>doc.revision))return {error:'superseded',status:409};
    const row=tx.findOne(index,{key}),body=tx.findOne(bodies,{key});
    if(doc.isPrivate){
      if(row)tx.delete(index,{id:row.id});
      if(body)tx.delete(bodies,{id:body.id});
    }else{
      // Equal-revision fence with no row = withdrawn. A delayed release must not reopen it.
      if(fence?.revision===doc.revision)return row?{ok:true}:{error:'superseded',status:409};
      if(!row && tx.count(index,{})>=LIMIT)return {error:'publication_limit',status:409};
      const metadata={key,title:doc.title,description:doc.description,excerpt:doc.content.replace(/\s+/g,' ').slice(0,140),author:member.name||'Member',categoryId:doc.categoryId,tagIds:doc.tagIds,date:row?.date||new Date().toISOString()};
      put(tx,index,row,metadata);put(tx,bodies,body,{key,content:doc.content});
    }
    put(tx,fences,fence,{key,owner:member.id,draftKey,revision:doc.revision});
    return {ok:true};
  });
}
function publicRow(row){const {key,title,description,excerpt,author,categoryId,tagIds,date}=row;return {id:key,title,description,excerpt,author,categoryId,tagIds,date,slug:'',type:'TEXT'};}
export function published(req,h,path){
  if(req.method!=='GET')return json({error:'method_not_allowed'},405);
  const ds=h.app.ds;
  if(path==='/api/published'){
    const page=Number(new URL(req.url).searchParams.get('page')||1);
    if(!Number.isInteger(page)||page<1||page>LIMIT/PAGE)return json({error:'bad_page'},400);
    const rows=ds.find(index,{}, {limit:PAGE+1,offset:(page-1)*PAGE,order:'desc'});
    return json({rows:rows.slice(0,PAGE).map(publicRow),more:rows.length>PAGE && page<LIMIT/PAGE});
  }
  const key=path.match(/^\/api\/published\/(pub[a-f0-9]{32})$/)?.[1];
  if(!key)return json({error:'not_found'},404);
  const row=ds.findOne(index,{key}), body=row&&ds.findOne(bodies,{key});
  if(!body)return json({error:'not_found'},404);
  const m=h.auth.getMember(),own=m&&ds.findOne(fences,{key,owner:m.id});
  return json({...publicRow(row),content:body.content,...(own?{editKey:own.draftKey}:{})});
}

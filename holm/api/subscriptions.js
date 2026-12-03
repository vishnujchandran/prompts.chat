// One relation in shared DS: only a category count is public. Member IDs and
// subscription lists never leave their owner's session. The transaction makes
// retries idempotent and keeps the count and the actual relation in agreement.
const table='category_subscriptions';
const reply=(body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'private, no-store','Vary':'Cookie, Authorization'}});
export function subscriptions(req,h,path){
  const member=h.auth.getMember(), ds=h.app.ds;
  const category=path.match(/^\/api\/categories\/([\w-]{1,100})\/subscribe$/)?.[1];
  if(!category && path!=='/api/me/subscriptions')return reply({error:'not_found'},404);
  if(category && !h.private.read('category-ids.txt').includes('\n'+category+'\n'))return reply({error:'not_found'},404);
  if(category && req.method==='GET')return reply({count:ds.count(table,{categoryId:category})});
  if(!member||!h.auth.isLoggedIn())return reply({error:'unauthorized'},401);
  if(req.headers.get('X-Member')!==member.id)return reply({error:'session_changed'},403);
  if(!category){
    if(req.method!=='GET')return reply({error:'method_not_allowed'},405);
    // The build enforces <=100 distinct category IDs; writes accept those IDs only.
    return reply({ids:ds.find(table,{memberId:member.id},{limit:100}).map(row=>row.categoryId)});
  }
  if(!['POST','DELETE'].includes(req.method))return reply({error:'method_not_allowed'},405);
  if(req.headers.get('Origin')!==new URL(req.url).origin)return reply({error:'origin'},403);
  const subscribed=req.method==='POST',selector={memberId:member.id,categoryId:category};
  return reply(ds.transaction(tx=>{
    const existing=tx.findOne(table,selector);
    if(subscribed&&!existing)tx.insert(table,selector);
    if(!subscribed&&existing)tx.delete(table,{id:existing.id});
    return {subscribed,count:tx.count(table,{categoryId:category})};
  }));
}

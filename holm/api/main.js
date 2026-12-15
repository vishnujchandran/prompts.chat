import {mayReadLegacy,welcome,protectedFile,protectedWeb} from './organization.js';
import {published,canReadPublication} from './publication.js';
import {botAuthoring} from './bot-authoring.js';
import {subscriptions} from './subscriptions.js';
import {textChanges} from './text-changes.js';
import {privatePrompts} from './private-prompts.js';
export {searchPrompts,getPrompt,searchBots,getBot,listMyPrompts,getMyPrompt,createPrompt,updatePrompt,deletePrompt,publishPrompt,withdrawPrompt} from './mcp-ops.js';

export const contract = {operations:{
  "search.prompts": {
    summary: "Search public prompts on this Holm-hosted prompt library",
    auth: "public", risk: "read", handler: "searchPrompts",
    input: {type:"object", properties:{query:{type:"string", maxLength:120}, limit:{type:"integer", minimum:1, maximum:25}}, additionalProperties:false},
    output: {type:"object", additionalProperties:true}
  },
  "get.prompt": {
    summary: "Get a public prompt by id from this Holm-hosted prompt library",
    auth: "public", risk: "read", handler: "getPrompt",
    input: {type:"object", properties:{id:{type:"string", pattern:"^pub[a-f0-9]{32}$"}}, required:["id"], additionalProperties:false},
    output: {type:"object", additionalProperties:true}
  },
  "search.bots": {
    summary: "Search public local bots on this Holm-hosted prompt library",
    auth: "public", risk: "read", handler: "searchBots",
    input: {type:"object", properties:{query:{type:"string", maxLength:120}, limit:{type:"integer", minimum:1, maximum:25}}, additionalProperties:false},
    output: {type:"object", additionalProperties:true}
  },
  "get.bot": {
    summary: "Get a public local bot by id from this Holm-hosted prompt library",
    auth: "public", risk: "read", handler: "getBot",
    input: {type:"object", properties:{id:{type:"string", pattern:"^bot[a-f0-9]{32}$"}}, required:["id"], additionalProperties:false},
    output: {type:"object", additionalProperties:true}
  },
  "my.prompts.list": {
    summary: "List prompts owned by your account on this Holm-hosted prompt library",
    auth: "user", risk: "read", handler: "listMyPrompts",
    input: {type:"object", properties:{limit:{type:"integer", minimum:1, maximum:50}}, additionalProperties:false},
    output: {type:"object", additionalProperties:true}
  },
  "my.prompt.get": {
    summary: "Get one prompt owned by your account on this Holm-hosted prompt library",
    auth: "user", risk: "read", handler: "getMyPrompt",
    input: {type:"object", properties:{id:{type:"string", pattern:"^pvt[a-f0-9]{32}$"}}, required:["id"], additionalProperties:false},
    output: {type:"object", additionalProperties:true}
  },
  "prompt.create": {
    summary: "Create a TEXT prompt in your account on this Holm-hosted prompt library",
    auth: "user", risk: "write", idempotency: "required", handler: "createPrompt",
    input: {type:"object", properties:{title:{type:"string", minLength:1, maxLength:200}, content:{type:"string", minLength:1, maxLength:32768}, description:{type:"string", maxLength:500}, publish:{type:"boolean"}}, required:["title","content"], additionalProperties:false},
    output: {type:"object", additionalProperties:true}
  },
  "prompt.update": {
    summary: "Update a prompt owned by your account on this Holm-hosted prompt library",
    auth: "user", risk: "write", idempotency: "required", handler: "updatePrompt",
    input: {type:"object", properties:{id:{type:"string", pattern:"^pvt[a-f0-9]{32}$"}, title:{type:"string", minLength:1, maxLength:200}, content:{type:"string", minLength:1, maxLength:32768}, description:{type:"string", maxLength:500}, expectedRevision:{type:"integer", minimum:1}}, required:["id"], additionalProperties:false},
    output: {type:"object", additionalProperties:true}
  },
  "prompt.delete": {
    summary: "Delete a prompt owned by your account and withdraw its public projection",
    auth: "user", risk: "destructive", idempotency: "required", handler: "deletePrompt",
    input: {type:"object", properties:{id:{type:"string", pattern:"^pvt[a-f0-9]{32}$"}}, required:["id"], additionalProperties:false},
    output: {type:"object", additionalProperties:true}
  },
  "prompt.publish": {
    summary: "Publish a prompt owned by your account to this Holm-hosted public library",
    auth: "user", risk: "write", idempotency: "required", handler: "publishPrompt",
    input: {type:"object", properties:{id:{type:"string", pattern:"^pvt[a-f0-9]{32}$"}, expectedRevision:{type:"integer", minimum:1}}, required:["id"], additionalProperties:false},
    output: {type:"object", additionalProperties:true}
  },
  "prompt.withdraw": {
    summary: "Withdraw a public prompt owned by your account from this Holm-hosted public library",
    auth: "user", risk: "destructive", idempotency: "required", handler: "withdrawPrompt",
    input: {type:"object", properties:{id:{type:"string", pattern:"^pvt[a-f0-9]{32}$"}, expectedRevision:{type:"integer", minimum:1}}, required:["id"], additionalProperties:false},
    output: {type:"object", additionalProperties:true}
  }
}};

// Holm v1: projected identity and private bookmarks; storage is never keyed by client identity.
const headers = {'Cache-Control':'private, no-store', Vary:'Cookie, Authorization','X-Content-Type-Options':'nosniff'};
const json = (data,status=200)=>Response.json(data,{status,headers});
function localPath(value, origin, expected) {
  if (!value) return null;
  const u=new URL(value,origin);
  if(u.origin!==origin || u.username || u.password || (expected && u.pathname!==expected)) return null;
  return u.pathname+u.search;
}
function returnPath(value) {
  if (!value || value.length>2048 || !/^\/(?!\/)/.test(value) || /[\\#\x00-\x1f]|%2f|%5c/i.test(value)) return '/';
  const u=new URL(value,'https://local.invalid');
  if (!/^\/(?:$|prompts(?:\/|$)|collection$|me\/prompts$|feed$|bots(?:\/|$)|skills$|promptmasters$|taste$|categories(?:\/|$)|tags(?:\/|$))/.test(u.pathname)) return '/';
  return u.pathname+u.search;
}
export default {
  async fetch(req, env) {
    const h=env.holm, url=new URL(req.url), path=url.pathname;
    const member=h.auth.isLoggedIn()?h.auth.getMember():null;
    if(!member&&path==='/'&&['GET','HEAD'].includes(req.method))return welcome(req,url,h);
    if(path==='/api/access'&&req.method==='GET')return json({approved:!!member,memberId:member?.id??null});
    if(['GET','HEAD'].includes(req.method)){
      const redirect=to=>new Response(null,{status:302,headers:{...headers,Location:to}});
      if(!member&&/^\/prompts\/pub[a-f0-9]{32}\/changes\/new\/?$/.test(path))return redirect('/login?return='+encodeURIComponent(path));
      if(!member&&/^\/bots\/(?:teams\/)?new\/?$/.test(path))return redirect('/login?return='+encodeURIComponent(path));
      if(path==='/support')return redirect('/');
      if(path==='/docs'||path==='/docs/guide')return redirect('/docs/self-hosting');
      if(path==='/login'||path==='/register'){
        const back=returnPath(url.searchParams.get('return'));
        if(h.auth.getMember())return redirect(back);
        const link=localPath(h.auth.getLoginURL(back),url.origin,'/auth/login');
        return link?redirect(link):json({error:'Account service unavailable'},503);
      }
    }
    if (!path.startsWith('/api/')) return protectedWeb(req,h,path);
    if (path==='/api/leaderboard' && req.method==='GET') {
      const period=url.searchParams.get('period')||'all';
      if(!['all','month','week'].includes(period))return json({error:'Invalid period'},400);
      return protectedFile(h,`/data/leaderboard-${period}.json`);
    }
    if (path==='/api/session' && req.method==='GET') {
      const m=h.auth.getMember(), back=returnPath(url.searchParams.get('return'));
      return json(m?{member:{id:m.id,name:m.name||'Member',picture:localPath(m.picture,url.origin)},account:localPath(h.auth.getAccountURL(back),url.origin,'/auth/account'),logout:localPath(h.auth.getLogoutURL(),url.origin,'/auth/logout')}:{member:null,login:localPath(h.auth.getLoginURL(back),url.origin,'/auth/login')});
    }
    if(path==='/api/bots'||path.startsWith('/api/bots/'))return botAuthoring(req,h,path);
    if(path==='/api/published'||path.startsWith('/api/published/'))return published(req,h,path,mayReadLegacy(h,member));
    if(path==='/api/me/subscriptions'||path.startsWith('/api/categories/'))return subscriptions(req,h,path);
    if(/^\/api\/prompts\/pub[a-f0-9]{32}\/changes(?:\/|$)/.test(path))return textChanges(req,h,path);
    if(path==='/api/me/prompts'||path==='/api/prompts'||path.startsWith('/api/prompts/'))return privatePrompts(req,h);
    if(path==='/api/media-generate'&&req.method==='GET')return json({imageModels:[],videoModels:[],audioModels:[]});
    if(path!=='/api/collection')return json({error:'Not found'},404);
    const m=h.auth.getMember();
    if(!m || !h.auth.isLoggedIn())return json({error:'Unauthorized'},401);
    if(req.headers.get('X-Member')!==m.id)return json({error:'Session changed'},403);
    const ds=h.app.member.ds, collection='bookmarks';
    if(req.method==='GET') {
      const id=url.searchParams.get('promptId');
      if(id)return json({saved:!!ds.findOne(collection,{promptId:id})});
      const cursor=url.searchParams.get('cursor')||'0';
      if(!/^\d{1,6}$/.test(cursor))return json({error:'Invalid cursor'},400);
      const offset=Number(cursor), rows=ds.find(collection,{}, {limit:31,offset,order:'desc'});
      return json({ids:rows.slice(0,30).map(x=>x.promptId),cursor:rows.length>30?String(offset+30):null});
    }
    if(!['POST','DELETE'].includes(req.method))return json({error:'Method not allowed'},405);
    if(req.headers.get('Origin')!==url.origin)return json({error:'Session changed'},403);
    let id=url.searchParams.get('promptId');
    if(req.method==='POST') {
      if(req.headers.get('content-type')?.split(';')[0]!=='application/json')return json({error:'JSON required'},415);
      if(Number(req.headers.get('content-length'))>512)return json({error:'Body too large'},413);
      const bytes=await req.arrayBuffer();if(bytes.byteLength>512)return json({error:'Body too large'},413);
      try{id=JSON.parse(new TextDecoder().decode(bytes)).promptId;}catch{return json({error:'Invalid JSON'},400);}
    }
    if(typeof id!=='string'|| !/^(?:[a-f0-9]{24}|pub[a-f0-9]{32})$/.test(id))return json({error:'Invalid prompt'},400);
    if(req.method==='POST' && !(id.startsWith('pub')?canReadPublication(h,id,mayReadLegacy(h,member)):h.private.read('catalog-ids.txt').includes('\n'+id+'\n')))return json({error:'Unknown prompt'},404);
    return json(ds.transaction(tx=>{
      const existing=tx.findOne(collection,{promptId:id});
      if(req.method==='POST'&&!existing)tx.insert(collection,{promptId:id});
      if(req.method==='DELETE'&&existing)tx.delete(collection,{id:existing.id});
      return {saved:req.method==='POST'};
    }));
  }
};

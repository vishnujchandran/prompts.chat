import React,{useEffect,useState} from 'react';
import {useTranslations} from 'use-intl';
import Categories from 'holm-view/Categories';
import Tags from 'holm-view/Tags';
import Category from 'holm-view/Category';
import Tag from 'holm-view/Tag';
import Feed from 'holm-view/Feed';
import {PagePending} from './page-placeholder';
import {identity,sessionData} from './identity';
import {privateRead} from './private-io';
import {cardData,full,useCatalog,type Catalog} from './library';

const byName=(a,b)=>a.name.localeCompare(b.name);
async function cards(rows,catalog){return Promise.all(rows.map(async p=>cardData(p,await full(p,catalog))))}
// Search the actual text as upstream does, without refetching a chunk for each hit.
async function search(rows,catalog,q){
 if(!q)return rows;
 const buckets=new Map();for(const row of rows){const key=row.id.slice(0,2);if(!buckets.has(key))buckets.set(key,[]);buckets.get(key).push(row)}
 const groups=[...buckets.values()],hits=new Set();
 await Promise.all(Array.from({length:Math.min(groups.length,6)},async()=>{for(let group;(group=groups.pop());){for(const row of group){if(row.title.toLowerCase().includes(q)||(await full(row,catalog)).toLowerCase().includes(q))hits.add(row.id)}}}));
 return rows.filter(r=>hits.has(r.id));
}
async function model(path:string,catalog:Catalog){
 const [section,slug]=path.slice(1).split('/'),isCategory=section==='categories',cats=new Map(),labels=new Map();
 for(const c of catalog.categories||[])cats.set(c.id,{...c,children:[],promptCount:0});
 for(const row of catalog.entries){
   if(row.category){const c=row.category,prev=cats.get(c.id)||{...c,children:[],promptCount:0};prev.promptCount++;cats.set(c.id,prev)}
   for(const tag of row.tags||[]){const prev=labels.get(tag.id)||{...tag,_count:{prompts:0}};prev._count.prompts++;labels.set(tag.id,prev)}
 }
 const session=sessionData(),subscribedIds=new Set<string>(session && section!=='tags'?(await privateRead('/api/me/subscriptions')).ids:[]);
 const categories=[...cats.values()].sort(byName).map(c=>({...c,_count:{prompts:c.promptCount}}));
 if(path==='/categories')return {View:Categories,session,rootCategories:categories,subscribedIds};
 if(path==='/tags')return {View:Tags,tags:[...labels.values()].sort((a,b)=>b._count.prompts-a._count.prompts||byName(a,b))};
 let rows=catalog.entries.slice().sort((a,b)=>(b.date||'').localeCompare(a.date||''));
 if(section==='feed')return {View:Feed,categories,subscriptions:categories.filter(c=>subscribedIds.has(c.id)).map(category=>({category})),prompts:await cards(rows.filter(p=>p.category&&subscribedIds.has(p.category.id)).slice(0,30),catalog)};
 const term=(isCategory?categories:[...labels.values()]).find(c=>c.slug===slug);if(!term)throw Error('Not found');
 const params=new URLSearchParams(location.search),page=Math.max(1,parseInt(params.get('page')||'1',10)||1),perPage=isCategory?30:24;
 rows=rows.filter(p=>isCategory?p.category?.id===term.id:p.tags?.some(t=>t.id===term.id));
 if(isCategory){
   rows=await search(rows,catalog,params.get('q')?.trim().toLowerCase());
   switch(params.get('sort')){case 'oldest':rows.reverse();break;case 'most_upvoted':rows.sort((a,b)=>(b.votes||0)-(a.votes||0));break;case 'most_contributors':rows.sort((a,b)=>(b.contributors?.length||0)-(a.contributors?.length||0));}
 }
 const totalPages=Math.ceil(rows.length/perPage);if(page>Math.max(1,totalPages))throw Error('Page not found');
 const prompts=await cards(rows.slice((page-1)*perPage,page*perPage),catalog);
 const props={session,slug,page,currentPage:page,totalPages,total:rows.length,totalPrompts:rows.length,prompts,botCount:0}; // directory snapshot has no bot taxonomy
 if(!isCategory)return {...props,View:Tag,tag:term};
 const res=await fetch(`/api/categories/${encodeURIComponent(term.id)}/subscribe`,{cache:'no-store'});if(!res.ok)throw Error('Category unavailable');
 return {...props,View:Category,isSubscribed:subscribedIds.has(term.id),category:{...term,_count:{...term._count,subscribers:(await res.json()).count}}};
}
export function TaxonomyPage({path}:{path:string}){
 const catalog=useCatalog(),section=path.split('/')[1],needsLogin=section==='feed'&&!identity?.member;
 const [data,setData]=useState(null),[error,setError]=useState(''),[attempt,retry]=useState(0);
 const t=useTranslations(path==='/feed'?'feed':path==='/categories'?'categories':section==='tags'?'tags':undefined),tSeo=useTranslations(path==='/categories'?'seo.categories':'seo'),tPrompts=useTranslations('prompts'),tBots=useTranslations('bots');
 useEffect(()=>{if(needsLogin)return;let active=true;setError('');model(path,catalog).then(v=>{if(active)setData(v)},e=>{if(active)setError(e.message)});return()=>{active=false}},[path,catalog,needsLogin,attempt]);
 useEffect(()=>{const count=(event:CustomEvent)=>setData(v=>v?.category?.id===event.detail.id?{...v,category:{...v.category,_count:{...v.category._count,subscribers:event.detail.count}}}:v);window.addEventListener('category-count',count);return()=>window.removeEventListener('category-count',count)},[]);
 if(needsLogin)return <section className="container py-6"><h1>Sign in required</h1>{identity?.login&&<a href={identity.login}>Sign in</a>}</section>;
 if(error)return <section className="container py-6" role="alert"><h1>{error}</h1><button onClick={()=>retry(i=>i+1)}>Retry</button></section>;
 if(!data)return <PagePending/>;
 const {View,...props}=data;return <View {...props} t={t} tSeo={tSeo} tPrompts={tPrompts} tBots={tBots}/>;
}

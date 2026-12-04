import React,{useCallback,useEffect,useMemo,useState} from 'react';
import {useTranslations} from 'use-intl';
import Bots from 'holm-listing/bots';
import Skills from 'holm-listing/skills';
import {FilterProvider} from '@/components/prompts/filter-context';
import {BOT_PLATFORM_INFO} from '@/lib/bots/schema';
import {useCatalog,cardData,full} from './library';
import {PagePending} from './page-placeholder';

export function BotsIndex({bots}){
  const terms=useCatalog(),t=useTranslations('bots'),tSeo=useTranslations('seo.bots');
  const params=Object.fromEntries(new URLSearchParams(location.search)),words=(params.q||'').toLowerCase().split(',').map(w=>w.trim()).filter(Boolean);
  const publicBots=bots.filter(b=>!b.isPrivate),categories=(terms.categories||[]).map(c=>({...c,count:publicBots.filter(b=>b.categoryId===c.id).length})).filter(c=>c.count),tags=(terms.tags||[]).filter(t=>publicBots.some(b=>b.tagIds?.includes(t.id)));
  const tagSlugs=(params.tag||'').split(',').filter(Boolean),filtered=publicBots.filter(b=>
    (!params.platform||b.platforms?.some(p=>BOT_PLATFORM_INFO[p]?.param===params.platform))&&(!params.category||categories.some(c=>c.id===b.categoryId&&c.slug===params.category))&&tagSlugs.every(slug=>tags.some(t=>t.slug===slug&&b.tagIds?.includes(t.id)))&&(!words.length||words.some(w=>[b.title,b.description].some(v=>v?.toLowerCase().includes(w)))));
  if(params.sort==='oldest')filtered.reverse();else if(params.sort==='upvotes')filtered.sort((a,b)=>(b.voteCount||0)-(a.voteCount||0));
  const page=Math.max(1,parseInt(params.page||'1',10)||1),totalPages=Math.max(1,Math.ceil(filtered.length/24));
  if(page>totalPages)return <section className="container py-6"><h1>Page not found</h1><a href="/bots">Bots</a></section>;
  const rows=filtered.slice((page-1)*24,page*24).map(b=>({...b,author:{id:b.author,name:b.author,username:b.author,avatar:null},config:{routines:(b.routineTypes||[]).map(type=>({type}))}}));
  return <Bots bots={rows} total={filtered.length} page={page} totalPages={totalPages} filterOptions={{categories,tags}} params={params} t={t} tSeo={tSeo}/>;
}
export function SkillsIndex(){
  const catalog=useCatalog(),t=useTranslations('prompts'),tSearch=useTranslations('search'),tSeo=useTranslations('seo.skills');
  const params=useMemo(()=>Object.fromEntries(new URLSearchParams(location.search)),[]);
  const [result,setResult]=useState(null),[error,setError]=useState(false),[attempt,retry]=useState(0);
  const pageOf=useCallback((rows,page)=>Promise.all(rows.slice((page-1)*24,page*24).map(async p=>cardData(p,await full(p,catalog)))),[catalog]);
  useEffect(()=>{let active=true;async function load(){let rows=catalog.entries.filter(p=>p.kind==='SKILL');const q=params.q?.trim().toLowerCase();if(q){const hits=[];for(let i=0;i<rows.length&&active;i+=12){const group=rows.slice(i,i+12);const matches=await Promise.all(group.map(async p=>[p.title,p.description||'',await full(p,catalog)].some(v=>v.toLowerCase().includes(q))));hits.push(...group.filter((_,idx)=>matches[idx]));}rows=hits;}
    rows.sort((a,b)=>params.sort==='upvotes'?(b.votes||0)-(a.votes||0):params.sort==='oldest'?(a.date||'').localeCompare(b.date||''):(b.date||'').localeCompare(a.date||''));const first=await pageOf(rows,1);if(active)setResult({rows,first});}
    load().catch(()=>{if(active)setError(true)});return()=>{active=false}},[catalog,params,pageOf,attempt]);
  const loadPage=useCallback(async page=>({prompts:await pageOf(result.rows,page),total:result.rows.length}),[pageOf,result]);
  if(error)return <section className="container py-6" role="alert">Could not load skills. <button onClick={()=>{setError(false);retry(n=>n+1)}}>Try again</button></section>;
  if(!result)return <PagePending/>;
  return <FilterProvider><Skills t={t} tSearch={tSearch} tSeo={tSeo} params={params} skills={result.first} total={result.rows.length} loadPage={loadPage}/></FilterProvider>;
}

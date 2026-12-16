import React,{useMemo,useState} from 'react';
import {useTranslations} from 'use-intl';
import Bots from 'holm-listing/bots';
import { Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { McpServerPopup } from './holm-mcp-popup';
import {BOT_PLATFORM_INFO} from '@/lib/bots/schema';
import {useCatalog,Cards} from './library';
import {DatasetTools} from './dataset-tools';

export function BotsIndex({bots}){
  const terms=useCatalog(),t=useTranslations('bots'),tSeo=useTranslations('seo.bots');
  const params=Object.fromEntries(new URLSearchParams(location.search)),words=(params.q||'').toLowerCase().split(',').map(w=>w.trim()).filter(Boolean);
  const publicBots=bots.filter(b=>!b.isPrivate),categories=(terms.categories||[]).map(c=>({...c,count:publicBots.filter(b=>b.categoryId===c.id).length})).filter(c=>c.count),tags=(terms.tags||[]).filter(t=>publicBots.some(b=>b.tagIds?.includes(t.id)));
  const tagSlugs=(params.tag||'').split(',').filter(Boolean),filtered=publicBots.filter(b=>
    (!params.platform||b.platforms?.some(p=>BOT_PLATFORM_INFO[p]?.param===params.platform))&&(!params.category||categories.some(c=>c.id===b.categoryId&&c.slug===params.category))&&tagSlugs.every(slug=>tags.some(t=>t.slug===slug&&b.tagIds?.includes(t.id)))&&(!words.length||words.some(w=>[b.title,b.description].some(v=>v?.toLowerCase().includes(w)))));
  if(params.sort==='oldest')filtered.reverse();else if(params.sort==='upvotes')filtered.sort((a,b)=>(b.voteCount||0)-(a.voteCount||0));
  const page=Math.max(1,parseInt(params.page||'1',10)||1),totalPages=Math.max(1,Math.ceil(filtered.length/24));
  if(page>totalPages)return <section className="container py-6"><h1>Page not found</h1><a href="/bots">Bots</a></section>;
  const rows=filtered.slice((page-1)*24,page*24).map(b=>({...b,author:{id:b.author,name:b.author,username:b.author,avatar:b.authorAvatar||null},config:{routines:(b.routineTypes||[]).map(type=>({type}))}}));
  return <Bots bots={rows} total={filtered.length} page={page} totalPages={totalPages} filterOptions={{categories,tags}} params={params} t={t} tSeo={tSeo}/>;
}
export function SkillsIndex(){
  const catalog=useCatalog(),t=useTranslations('prompts'),tSearch=useTranslations('search'),tSeo=useTranslations('seo.skills');
  const params=useMemo(()=>Object.fromEntries(new URLSearchParams(location.search)),[]);
  const [limit,setLimit]=useState(24);
  const filtered=useMemo(()=>{
    const q=String(params.q||'').trim().toLowerCase();
    const rows=catalog.entries.filter(p=>p.kind==='SKILL'&&(!q||[p.title,p.description,p.excerpt,p.author].filter(Boolean).some(v=>String(v).toLowerCase().includes(q))));
    return rows.sort((a,b)=>params.sort==='upvotes'?(b.votes||0)-(a.votes||0):params.sort==='oldest'?(a.date||'').localeCompare(b.date||''):(b.date||'').localeCompare(a.date||''));
  },[catalog,params.q,params.sort]);
  const rows=filtered.slice(0,limit);
  return <section className="container py-6">
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
      <div className="flex items-baseline gap-2">
        <h1 className="text-lg font-semibold">{tSeo('heading')}</h1>
        <span className="text-xs text-muted-foreground">{tSearch('found',{count:filtered.length})}</span>
      </div>
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
        <div className="flex items-center gap-2">
          <DatasetTools listing="skills"/>
          <McpServerPopup baseUrl={typeof window !== 'undefined' ? window.location.origin + '/_holm' : undefined} resource="skills" />
        </div>
        <Button size="sm" className="h-8 text-xs w-full sm:w-auto" asChild><a href="/prompts/new?type=SKILL"><Plus className="h-3.5 w-3.5 mr-1"/>{t('createSkill')}</a></Button>
      </div>
    </div>
    <p className="text-sm text-muted-foreground mb-6">{t('skillsDescription')}</p>
    {filtered.length?<><Cards rows={rows} layout="listing"/>{rows.length<filtered.length&&<div className="mt-8 flex justify-center"><Button variant="outline" onClick={()=>setLimit(n=>n+24)}>{t('loadMore')}</Button></div>}</>:<div className="rounded-lg border p-8 text-center"><h2 className="text-lg font-semibold">No skills found</h2><p className="mt-2 text-sm text-muted-foreground">Agent skills published on this installation will appear here.</p></div>}
  </section>;
}

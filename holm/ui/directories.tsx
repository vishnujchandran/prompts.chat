import React, { useMemo, useState } from 'react';
import { useTranslations } from 'use-intl';
import { BotCard } from '@/components/bots/bot-card';
import { TeamCard } from '@/components/bots/teams/team-card';
import { Button } from '@/components/ui/button';
import { getBotUrl } from '@/lib/urls';
import { Cards, useCatalog } from './library';

// Only mount a page of cards (and therefore only load a page of prompt bodies).
function Directory({ title, items, render, searchText = item => item.title }) {
  const initial = new URLSearchParams(location.search).get('q') || '';
  const [q, setQuery] = useState(initial), [limit, setLimit] = useState(24);
  const matches = useMemo(() => items.filter(i => searchText(i).toLowerCase().includes(q.trim().toLowerCase())), [items, searchText, q]);
  const rows = useMemo(() => matches.slice(0, limit), [matches, limit]);
  return <section className="container py-6 space-y-4"><h1 className="text-2xl font-semibold">{title}</h1>
    <input type="search" className="border rounded-md px-3 py-2 w-full max-w-md" aria-label={`Search ${title}`} placeholder={`Search ${title}…`} value={q} onChange={e => {
      const value=e.target.value, url=new URL(location.href); if(value) url.searchParams.set('q',value); else url.searchParams.delete('q'); history.replaceState(null,'',url);setQuery(value);setLimit(24);
    }}/><p role="status">{matches.length} found</p>{rows.length ? render(rows) : <p>No results.</p>}
    {limit<matches.length && <Button variant="outline" onClick={()=>setLimit(limit+24)}>Show more</Button>}
  </section>;
}
const grid = 'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4';
export function CatalogDirectory({path}) {
  const {entries}=useCatalog(); const section=path.slice(1), user=section.startsWith('@');
  const terms=section==='tags'||section==='categories';
  const items=useMemo(()=>{
    if (terms) {
      const map=new Map();for(const row of entries) for(const term of (section==='tags'?row.tags:row.category?[row.category]:[])||[]) {
        const item=map.get(term.slug)||{title:term.name,slug:term.slug,count:0};item.count++;map.set(term.slug,item);
      }return [...map.values()].sort((a,b)=>b.count-a.count||a.title.localeCompare(b.title));
    }
    return entries.filter(row=>user?(row.username||row.author)===section.slice(1):row.kind===section.replace('skills','skill').toUpperCase());
  },[entries,section]);
  return <Directory title={user?`${section} · catalog prompts`:section[0].toUpperCase()+section.slice(1)} items={items} render={rows=>terms?<div className={grid}>{rows.map(i=><a className="border rounded-md p-3 hover:underline" key={i.slug} href={`/prompts/?${section==='tags'?'tag':'category'}=${encodeURIComponent(i.slug)}`}>{i.title} ({i.count})</a>)}</div>:<Cards rows={rows}/>}/>;
}
export function BotDirectory({path,bots,teams}) {
  const t=useTranslations('nav'), isTeam=path==='/bots/teams'||path.startsWith('/bots/teams/');
  const root=isTeam?'/bots/teams':'/bots', title=t(isTeam?'teams':'bots');
  if(path===root) return <Directory title={title} items={isTeam?teams:bots} searchText={i=>[i.title,i.description,i.author].join(' ')} render={rows=><div className={grid}>{rows.map(i=>isTeam?
    <TeamCard key={i.slug} team={{...i,excerpt:i.description,memberCount:i.members.length}}/>:
    <BotCard key={i.id} bot={{...i,config:{routines:[]},author:{username:i.author,name:i.author,id:i.author,avatar:null}}}/>)}</div>}/>;
  const item=isTeam?teams.find(x=>path===`${root}/${x.slug}`):bots.find(x=>path===getBotUrl(x.id,x.slug)||path===getBotUrl(x.id));
  return <section className="container py-6 max-w-3xl space-y-4"><a href={root}>← {title}</a><h1 className="text-2xl font-semibold">{item?.title||'Not found'}</h1>{item&&<><p>{item.description}</p><p>By {item.author}</p>{isTeam?<><h2>Members</h2><ul>{item.members.map(m=>{
    const bot=bots.find(b=>b.id===m.id);return <li key={m.id}>{bot?<a className="underline" href={getBotUrl(bot.id,bot.slug)}>{m.name}</a>:m.name} · {m.role}</li>;
  })}</ul></>:<p>{item.platforms.join(' · ')}</p>}<p className="text-muted-foreground">Public directory snapshot. Install instructions are not packaged.</p></>}</section>;
}

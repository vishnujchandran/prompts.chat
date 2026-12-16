import React,{useMemo} from 'react';
import {useTranslations} from 'use-intl';
import TeamIndex from 'holm-team/index';
const TeamDetail=React.lazy(()=>import('holm-team/detail'));
import {BOT_PLATFORM_INFO} from '@/lib/bots/schema';
import {useCatalog} from './library';

const attribution=(name,avatar=null)=>({username:name,name,avatar:avatar||null,verified:false});
function project(team,bots,terms){
 const members=(team.members||[]).flatMap(m=>{
  const id=m.botId||m.id,bot=m.botSummary||bots.get(id);
  if(!bot||bot.isPrivate)return [];
  return [{id,slug:bot.slug,title:bot.title,role:m.role||null,description:m.description||null,icon:bot.icon,color:bot.color,computerRequirements:bot.computerRequirements||[],botSummary:bot}];
 });
 const visible=new Set(members.map(m=>m.id)),links=(team.links||[]).filter(l=>visible.has(l.fromBotId)&&visible.has(l.toBotId));
 return {...team,id:team.id||team.slug,author:attribution(team.author,team.authorAvatar),installable:false,voted:false,voteCount:0,members,links,
  category:terms.categories?.find(c=>c.id===(team.categoryId||team.input?.categoryId)),tags:(terms.tags||[]).filter(t=>(team.tagIds||team.input?.tagIds||[]).includes(t.id))};
}
export function TeamDirectory({teams,bots}){
 const terms=useCatalog(),t=useTranslations('bots.teams'),tSeo=useTranslations('seo.botTeams'),tBots=useTranslations('bots');
 const graphs=useMemo(()=>{const index=new Map(bots.filter(b=>!b.isPrivate).map(b=>[b.id,b]));return teams.map(row=>project(row,index,terms))},[teams,bots,terms]);
 const params=Object.fromEntries(new URLSearchParams(location.search));
 const words=(params.q||'').toLowerCase().split(/[,\s]+/).filter(Boolean),tagSlugs=(params.tag||'').split(',').filter(Boolean);
 const filtered=graphs.filter(g=>(!params.category||g.category?.slug===params.category)&&tagSlugs.every(tag=>g.tags.some(t=>t.slug===tag))&&(!params.platform||g.members.some(m=>m.botSummary.platforms?.some(p=>BOT_PLATFORM_INFO[p]?.param===params.platform)))&&words.every(w=>[g.title,g.description,...g.members.map(m=>m.title)].join(' ').toLowerCase().includes(w)));
 if(params.sort==='oldest')filtered.reverse();
 const page=Math.max(1,parseInt(params.page||'1',10)||1),totalPages=Math.max(1,Math.ceil(filtered.length/24));
 if(page>totalPages)return <section className="container py-6"><h1>Page not found</h1><a href="/bots/teams">Teams</a></section>;
 const categories=[...new Map(graphs.filter(g=>g.category).map(g=>[g.category.id,g.category])).values()],tags=[...new Map(graphs.flatMap(g=>g.tags.map(tag=>[tag.id,tag]))).values()];
 return <TeamIndex teams={filtered.slice((page-1)*24,page*24)} total={filtered.length} page={page} totalPages={totalPages} t={t} tSeo={tSeo} tBots={tBots} params={params} filterOptions={{categories,tags}} isFiltered={['q','platform','category','tag','sort'].some(k=>!!params[k])}/>;
}
export function TeamDetailPage({doc,bots=[]}){
 const terms=useCatalog(),t=useTranslations('bots.teams');
 const graph=useMemo(()=>project(doc,new Map(bots.map(b=>[b.id,b])),terms),[doc,bots,terms]);
 const team={...graph,members:graph.members.map(m=>({role:m.role,description:m.description,bot:{...m.botSummary,author:attribution(m.botSummary.author,m.botSummary.authorAvatar),voteCount:0,config:m.botSummary.config||{routines:[]}}}))};
 return <TeamDetail team={team} graphTeams={[graph]} t={t} canEdit={doc.canEdit===true}/>;
}

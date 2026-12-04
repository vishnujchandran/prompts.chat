import React,{useMemo} from 'react';
import { ArrowRight,Clock,Search,Star } from 'lucide-react';
import { useTranslations } from 'use-intl';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { useCatalog,Cards } from './library';

// Local text search in the upstream mobile hero slot; no hosted video or AI claim.
export function HeroCategories(){const t=useTranslations('heroIndustries');return <div className="flex flex-col items-center gap-4 w-full"><form action="/prompts/" className="w-full max-w-lg"><div className="relative"><Search aria-hidden="true" className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground"/><Input name="q" aria-label={t('searchPlaceholder')} placeholder={t('searchPlaceholder')} className="w-full pl-12 pr-4 h-12 text-base bg-background/80 border-2 border-primary/30 rounded-xl shadow-sm"/></div></form></div>}
// Only render sections whose upstream ordering can be derived from the bundled data.
export function DiscoveryPrompts({isHomepage=false}){
 const {entries}=useCatalog(),t=useTranslations(),limit=isHomepage?9:15;
 const sections=useMemo(()=>{const latest=entries.filter(p=>p.date).sort((a,b)=>b.date.localeCompare(a.date));return [{key:'featuredPrompts',Icon:Star,rows:latest.filter(p=>p.featured).slice(0,limit)},{key:'latestPrompts',Icon:Clock,rows:latest.slice(0,limit)}]},[entries,limit]);
 if(!entries.length)return <section className="container py-12"><h2 className="text-xl font-semibold">No public prompts yet</h2><p className="mt-2 text-muted-foreground">Prompts published here will appear in the library.</p><a className="mt-4 inline-block underline" href="/prompts/new">Create a prompt</a></section>;
 return <div className={isHomepage?'flex flex-col':'container py-6'}>{sections.filter(s=>s.rows.length).map(({key,Icon,rows})=><section key={key} className={isHomepage?'py-12 border-b':'pb-8 mb-8 border-b'}><div className={isHomepage?'container':''}><div className="flex items-center justify-between mb-6"><div className="flex items-center gap-2"><Icon className="h-5 w-5 text-muted-foreground"/><h2 className="text-xl font-semibold">{t('discovery.'+key)}</h2></div><Button variant="ghost" size="sm" asChild><a href="/prompts/">{t('feed.browseAll')}<ArrowRight/></a></Button></div><Cards rows={rows}/></div></section>)}</div>;
}

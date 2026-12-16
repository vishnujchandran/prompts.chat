// Only the data loader is replaced. Keep the pinned server pages' final JSX and
// fail the build on upstream changes rather than silently using stale selectors.
import fs from 'node:fs/promises';
import path from 'node:path';
import {createHash} from 'node:crypto';
export function installListingViews(b,root,here){
  b.onResolve({filter:/^holm-listing\/(bots|skills)$/},a=>({path:a.path.split('/')[1],namespace:'listing-page'}));
  b.onLoad({filter:/.*/,namespace:'listing-page'},async({path:name})=>{
    const source=await fs.readFile(path.join(root,'src/app',name,'page.tsx'),'utf8');
    const hash={bots:'0922443c139ffac1fcdb46c52d12b841640d66a594ae5fc5e7e1b0010dc07876',skills:'fdf1b9881094cd4c5b23a4e48e8898464969070e764edafb3d5973c6ad89e89d'}[name];
    if(createHash('sha256').update(source).digest('hex')!==hash)throw Error('Review upstream '+name+' page');
    const start=source.lastIndexOf('\n  return (\n    <div className="container py-6">');if(start<0)throw Error(name);
    let jsx=source.slice(start).replace(/<JsonLd\s[\s\S]*?\n      \/>/,'').replace(/\{!config\.homepage\?\.useCloneBranding && \([\s\S]*?\n          \)\}/,`<div className="flex items-center gap-2"><DatasetTools listing="${name}"/><McpServerPopup resource="${name}" /></div>`);
    const imports=`import {DatasetTools} from './ui/dataset-tools';import {McpServerPopup} from './ui/holm-mcp-popup';import Link from 'next/link';import {Button} from '@/components/ui/button';import {Plus,Users,ChevronLeft,ChevronRight} from 'lucide-react';`;
    if(name==='bots'){
      jsx=jsx.replace(/isWidget\(item\) \? \([\s\S]*?\) : \(\s*(<BotCard[^\n]+\/>)\s*\)/,'$1');
      const href=source.slice(source.indexOf('function pageHref('),source.indexOf('export default async function BotsPage'));
      return {resolveDir:here,loader:'tsx',contents:imports+`import {BotCard} from '@/components/bots/bot-card';import {BotFilters} from '@/components/bots/bot-filters';const FILTER_KEYS=['q','platform','category','tag','sort'];${href}\nexport default function View({t,tSeo,params,total,page,totalPages,bots,filterOptions}){const gridItems=bots.map((bot,i)=>({bot,position:(page-1)*24+i+1}));${jsx}`};
    }
    // Never open the TEXT editor pretending that it can save a skill file.
    jsx=jsx.replace('asChild>\n            <Link href="/prompts/new?type=SKILL">','disabled title="Skill authoring is not available on this installation.">').replace(/\n            <\/Link>/,'').replace('initialPrompts={skills}','loadPage={loadPage} initialPrompts={skills}');
    return {resolveDir:here,loader:'tsx',contents:imports+`import {InfinitePromptList} from '@/components/prompts/infinite-prompt-list';export default function View({t,tSeo,tSearch,params,skills,total,loadPage}){${jsx}`};
  });
    b.onLoad({filter:/\/hf-data-studio-dropdown\.tsx$/},async({path:file})=>{
      const src=await fs.readFile(file,'utf8');
      return {loader:'tsx',resolveDir:path.dirname(file),contents:src.replaceAll(', "_blank");',', "_blank", "noopener,noreferrer");').replace('<ChevronDown className="h-3 w-3" />','<span className="sr-only">Edit public dataset query</span><ChevronDown className="h-3 w-3" />')};
    });
  b.onLoad({filter:/\/prompts\/infinite-prompt-list\.tsx$/},async({path:file})=>{
    let s=await fs.readFile(file,'utf8');
    if(createHash('sha256').update(s).digest('hex')!=='c9a4f764d5cb752381f3bd486b064d7f88ebf721770a90e9a2653e98bba72a71')throw Error('Review upstream infinite list');
    const start=s.indexOf('      const response = await fetch('),end=s.indexOf('      // Deduplicate',start);
    if(start<0||end<0||!s.includes('  initialTotal,\n  filters'))throw Error('Review infinite list data transport');
    s=(s.slice(0,start)+'      const data=await loadPage(nextPage); if(controller.signal.aborted)return;\n'+s.slice(end)).replace('  initialTotal,\n  filters','  initialTotal, loadPage,\n  filters').replace('isLoading, hasMore, page, filters]','isLoading, hasMore, page, filters, loadPage]');
    s=s.replace(/import \{ WidgetCard \}[^\n]+\n/,'').replace(/import \{ injectWidgets, isWidget \}[^\n]+\n/,'').replace('isMounted ? injectWidgets(prompts, { filters }) : prompts','prompts').replace(/isWidget\(item\) \? \([\s\S]*?\) : \(\s*(<PromptCard[^\n]+\/>)\s*\)/,'$1');
    return {loader:'tsx',resolveDir:path.dirname(file),contents:s};
  });
}

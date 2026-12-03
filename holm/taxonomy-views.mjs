// Extract only the final JSX return from the reviewed upstream server pages.
// Local loader supplies the props; never emulate Prisma or run server queries in the browser.
import fs from 'node:fs/promises';
import path from 'node:path';
import {createHash} from 'node:crypto';
const views={
 Feed:['feed','01a2f92a93f0125979237354d7ae11562e23bbc53277a63851130155815e02fe'],
 Categories:['categories/(index)','0d6ddadcc56225ef7add3c035937a3c6c923ea374ee5e3af5a30f0cf3b7cfe69'],
 Tags:['tags/(index)','9da4ea9aa234f8c056158723beeb6b34e902746af1d1163fdde8ac1b7311b2bc'],
 Category:['categories/[slug]','418298406a9b8bccf21474ad160cb7af4c55802133b3a4d4cb4c839e2755fc67'],
 Tag:['tags/[slug]','4dbac3dbb8c3153bd3fa9eeec9e4901f15bee3bea7c81d9ae78582ee1da01f77'],
};
export function installTaxonomyViews(build,root,here){
 build.onResolve({filter:/^holm-view\//},({path})=>({path:path.slice(10),namespace:'taxonomy-view'}));
 build.onLoad({filter:/.*/,namespace:'taxonomy-view'},async({path:name})=>{
   const [route,hash]=views[name];const source=await fs.readFile(path.join(root,'src/app',route,'page.tsx'),'utf8');
   if(createHash('sha256').update(source).digest('hex')!==hash)throw Error('Review changed upstream '+route);
   const start=source.lastIndexOf('\n  return (\n    <div className="container py-6">');if(start<0)throw Error(route);
   // The client has no SEO indexing payload or configured MCP provider. Leave those disabled.
   let jsx=source.slice(start).replace(/<JsonLd\s+data=\{\[[\s\S]*?\]\}\s*\/>/,'').replace(/\{config\.features\.mcp !== false && <McpServerPopup[^\n]*\/>\}/g,'');
   return {resolveDir:here,loader:'tsx',contents:`import Link from 'next/link';
     import {ArrowLeft,ArrowRight,Bell,Bot,ChevronRight,FolderOpen,Sparkles,Tag} from 'lucide-react';
     import {Button} from '@/components/ui/button';import {Badge} from '@/components/ui/badge';
     import {PromptList} from '@/components/prompts/prompt-list';import {PromptCard} from '@/components/prompts/prompt-card';
     import {SubscribeButton} from '@/components/categories/subscribe-button';import {CategoryFilters} from '@/components/categories/category-filters';
     const paginatedPath=(path,n)=>n===1?path:path+'?page='+n;
     export default function View({session,rootCategories,subscriptions,subscribedIds,categories,tags,category,tag,isSubscribed,totalPrompts,botCount,slug,page,currentPage,totalPages,total,prompts,t,tSeo,tBots,tPrompts}){${jsx}`};
 });
 build.onLoad({filter:/\/categories\/subscribe-button\.tsx$/},async({path:file})=>{
   const source=await fs.readFile(file,'utf8');const call='await fetch(`/api/categories/';if(source.split(call).length!==2)throw Error('Review subscription transport');
   return {loader:'tsx',resolveDir:path.dirname(file),contents:source.replace(call,'await subscriptionFetch(`/api/categories/')+'\nimport {subscriptionFetch} from "holm-subscription-transport";'};
 });
 build.onResolve({filter:/^holm-subscription-transport$/},()=>({path:path.join(here,'ui/subscription-transport.ts')}));
}

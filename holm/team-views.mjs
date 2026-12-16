// Pinned server-page JSX, without Prisma/Next server imports. Unsupported actions
// are omitted; the original graph, cards, dialog, filters and navigation still run.
import fs from 'node:fs/promises';
import path from 'node:path';
import {createHash} from 'node:crypto';
async function pinned(file,hash){const s=await fs.readFile(file,'utf8');if(createHash('sha256').update(s).digest('hex')!==hash)throw Error('Review upstream team view: '+file);return s;}
export function installTeamViews(b,root,here){
 b.onResolve({filter:/^holm-team\/(index|detail)$/},({path})=>({path:path.split('/')[1],namespace:'team-page'}));
 b.onLoad({filter:/.*/,namespace:'team-page'},async({path:name})=>{
  const detail=name==='detail',route=detail?'bots/teams/[slug]':'bots/teams';
  const s=await pinned(path.join(root,'src/app',route,'page.tsx'),detail?'03ffadb50f2f00fa0e60ca45170b87edd602dc51bb45573b5db80549bfa48aca':'091b23e32579730e294e378fd1a893470603e2851f6b1b08eb242b2a2429e287');
  let jsx=s.slice(s.lastIndexOf('\n  return (\n    <div className="container')).replace(/<JsonLd[\s\S]*?\n      \/>/,'');
  const imports=`import Link from 'next/link';import {ArrowLeft,ArrowRight,ChevronLeft,ChevronRight,Plus,Users,Workflow,Star,Pencil} from 'lucide-react';import {Button} from '@/components/ui/button';import {Badge} from '@/components/ui/badge';import {lazy} from 'react';const BotTeamsGraph=lazy(()=>import('@/components/bots/teams/bot-teams-graph').then(m=>({default:m.BotTeamsGraph})));import {getBotTeamUrl,getBotUrl} from '@/lib/urls';`;
  if(!detail){
   jsx=jsx.replace(/\{!config\.homepage\?\.useCloneBranding && \([\s\S]*?\n          \)\}/,'<div className="flex items-center gap-2"><DatasetTools listing="teams"/><McpServerPopup resource="teams" /></div>').replace('teams={teams.map((team) => toTeamGraphTeam(team, { voted: voted.has(team.id) }))}','teams={teams}').replace('widgets={widgets}','').replace('isLoggedIn={!!session?.user}','').replace('teamExcerpt(team.description)','team.description');
   const href=s.slice(s.indexOf('function pageHref('),s.indexOf('export default async function BotTeamsPage'));
   return {loader:'tsx',resolveDir:here,contents:imports+`import {DatasetTools} from './ui/dataset-tools';import {McpServerPopup} from './ui/holm-mcp-popup';import {TeamFilters} from '@/components/bots/teams/team-filters';const FILTER_KEYS=['q','platform','category','tag','sort'];${href}\nexport default function Index({teams,total,page,totalPages,t,tSeo,tBots,params,filterOptions,isFiltered}){${jsx}`};
  }
  jsx=jsx.slice(0,jsx.indexOf('      {changeRequests.length'))+'    </div>\n  );\n}';
  jsx=jsx.replace(/\{canProposeChange && \([\s\S]*?\n          \)\}/,'').replace('canEditTeam(team, viewer)','canEdit').replace('<BotTeamActions team={{ slug: team.slug }} />','<Button size="sm" variant="outline" className="h-8 text-xs" asChild><Link href={getBotTeamUrl(team.slug)+"/edit"}><Pencil className="h-3.5 w-3.5 mr-1"/>{t("edit")}</Link></Button>').replace(/\{team.members.length > 0 && \(\s*<UpvoteButton[\s\S]*?\/>(\s*)\)\}/,'').replace(/<TeamInstall\s[\s\S]*?\n          \/>/,'').replace('teams={[toTeamGraphTeam(team, { voted })]}','teams={graphTeams}');
  return {loader:'tsx',resolveDir:here,contents:imports+`import {BotCard} from '@/components/bots/bot-card';import {BotAvatar} from '@/components/bots/bot-avatar';import {TeamMarkdown} from '@/components/bots/teams/team-markdown';import {PromptAuthor} from '@/components/prompts/prompt-author';export default function Detail({team,graphTeams,t,canEdit}){const titles=new Map(team.members.map(m=>[m.bot.id,m.bot]));${jsx}`};
 });
 // A graph member's description/platforms are already in the visible public projection.
 b.onLoad({filter:/\/bot-team-member-dialog\.tsx$/},async({path:file})=>{
  let s=await pinned(file,'5fde33fefda377aa7217cbfd43c25fa545eb0b48c9ec861c7ff305b75f13c249');
  s=s.slice(0,s.indexOf('  const [details,'))+'  const data=member?.botSummary, loaded=!!member;\n'+s.slice(s.indexOf('  return (\n    <Dialog open='));
  s=s.replace(/          <section className="min-w-0 space-y-3">[\s\S]*?          <\/section>/,'');return {loader:'tsx',resolveDir:path.dirname(file),contents:s};
 });
 b.onResolve({filter:/^@\/components\/(prompts\/upvote-button|bots\/teams\/team-install)$/},args=>args.importer.endsWith('/bot-teams-graph.tsx')?{path:'disabled',namespace:'team-disabled'}:undefined);
 b.onLoad({filter:/.*/,namespace:'team-disabled'},()=>({contents:'export const UpvoteButton=()=>null,TeamInstall=()=>null;'}));
}

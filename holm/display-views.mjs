// Upstream co-locates display constants/predicates with eagerly constructed Zod
// schemas. For read-only imports, expose only the pinned, unchanged declarations
// below. Forms, BOT prompt conversion and the server retain the full validators.
import fs from 'node:fs/promises';
import path from 'node:path';
import {createHash} from 'node:crypto';
const schema='src/lib/bots/schema.ts',trending='src/lib/trending.ts';
const hashes={
 'src/components/bots/bot-card.tsx':'c5fe36455cf70415bfb1bafe3d8e1145386fe70c598b4949fbdc224e4900e478',
 [schema]:'1ea18af313460a14fc6f2eef85c423c9ed634861326424eea8accf0b555182ee',
 [trending]:'ab9cf51a5d929ec5bb26aa709119e99c16a7e4ac6fce8ce1b24f0c899c501f1c',
};
const displays=new Set(['BOT_PLATFORMS','BOT_PLATFORM_INFO','BOT_ICONS','BOT_COLORS','BOT_COMPUTER_REQUIREMENTS','isBotIconName','isBotColor','normalizeComputerRequirements','isTrending']);
async function source(root,file){const s=await fs.readFile(path.join(root,file),'utf8');if(createHash('sha256').update(s).digest('hex')!==hashes[file])throw Error('Review upstream display exports: '+file);return s;}
export function installDisplayViews(build,root){
 build.onResolve({filter:/^@\/lib\/(bots\/schema|trending)$/},args=>{
  if(args.path.endsWith('/trending'))return /\/(prompt-card|bot-card|trending-prompt-button)\.tsx$/.test(args.importer)||args.namespace==='directory-card'?{path:trending,namespace:'read-only-bot'}:undefined;
  // Only consumers known to use presentation APIs; never redirect a form/schema.
  if(/\/(bot-(?:avatar|computer-badge|platform-badge|platform-icons|filters)|team-filters|bot-teams-graph|teams|listing-pages)\.tsx$/.test(args.importer))return {path:schema,namespace:'read-only-bot'};
 });
 build.onLoad({filter:/.*/,namespace:'read-only-bot'},async({path:file})=>{
  const s=await source(root,file),decls=s.matchAll(/^export (?:const|function) (\w+)\b[\s\S]*?(?=^export |(?![\s\S]))/gm);
  const code=[...decls].filter(m=>displays.has(m[1])).map(m=>m[0]).join('\n');return {contents:code,loader:'ts'};
 });
 build.onLoad({filter:/\/components\/prompts\/prompt-card\.tsx$/},async({path:file})=>{
  const s=await fs.readFile(file,'utf8');const before='import { BotCard, promptToBotCardData } from "@/components/bots/bot-card";',call='<BotCard bot={promptToBotCardData(props.prompt)} />';
  if(!s.includes(before)||!s.includes(call))throw Error('Review BOT prompt card dispatch');
  return {resolveDir:path.dirname(file),loader:'tsx',contents:s.replace(before,`import {lazy} from 'react';const BotPrompt=lazy(()=>import('@/components/bots/bot-card').then(({BotCard,promptToBotCardData})=>({default:({prompt})=><BotCard bot={promptToBotCardData(prompt)}/>})));`).replace(call,'<BotPrompt prompt={props.prompt}/>')};
 });
 // Only the BOT prompt fallback requires the converter and its validation. For
 // directory cards the caller has already supplied BotCardData; isolate that view.
 build.onResolve({filter:/^@\/components\/bots\/bot-card$/},args=>args.kind==='dynamic-import'?undefined:{path:'card',namespace:'directory-card'});
 build.onLoad({filter:/.*/,namespace:'directory-card'},async()=>{
  const name='src/components/bots/bot-card.tsx',file=path.join(root,name),s=await source(root,name);const start=s.indexOf('export function promptToBotCardData('),end=s.indexOf('interface BotCardProps',start);if(start<0||end<0)throw Error('Review directory card boundary');return {contents:s.slice(0,start)+s.slice(end),loader:'tsx',resolveDir:path.dirname(file)};
 });
}

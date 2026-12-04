// Pinned upstream TEXT change-request views. Only replace server queries, transport
// and out-of-scope SKILL/BOT/classifier/reopen/dismiss branches. Do not patch upstream.
import fs from 'node:fs/promises';import path from 'node:path';import {createHash} from 'node:crypto';
const detail='src/components/prompts/change-request-detail.tsx',create='src/app/prompts/[id]/changes/new/page.tsx';
const pins={[create]:'81476b6adde3c74a9fd9a3d7cdd70f1cbbdb4ce6821e236273884ecb7e36b0f2',[detail]:'97499daf3d3166b3c332e739d75507a5b0c2e13242f298f14776280cef709c6a','change-request-form.tsx':'15baf263dda6b119e2038f7c9df735f5907f9561b8e2fe12421aaa827740a979','change-request-actions.tsx':'88760ae8ca060b0c24f206e86cae44eabbb69dfd024a3dcf9a8a1f6a99185757'};
async function pinned(file,key){const s=await fs.readFile(file,'utf8');if(createHash('sha256').update(s).digest('hex')!==pins[key])throw Error('Review upstream change-request UI: '+key);return s;}
export function installReviewViews(b,root,here){
 b.onResolve({filter:/^holm-review\/(detail|create)$/},a=>({path:a.path.split('/')[1],namespace:'review-page'}));
 b.onLoad({filter:/.*/,namespace:'review-page'},async({path:name})=>{
  const file=name==='create'?create:detail,s=await pinned(path.join(root,file),file);
  let jsx=s.slice(s.lastIndexOf('\n  return ('));
  const common=`import Link from 'next/link';import {Button} from '@/components/ui/button';import {ArrowLeft,Clock,Check,X,FileText} from 'lucide-react';`;
  if(name==='create')return {loader:'tsx',resolveDir:here,contents:common+`import {ChangeRequestForm} from '@/components/prompts/change-request-form';export default function Create({t,prompt,id}){${jsx.replace('{/* Form */}','<p className="mb-4 text-sm text-muted-foreground">Your suggestion and reason will be visible to anyone who can read this public prompt.</p>').replace('currentContent={prompt.content}','baseRevision={prompt.reviewRevision} currentContent={prompt.content}')}`};
  jsx=jsx.slice(0,jsx.indexOf('      {/* Reopen button'))+'    </div>\n  );\n}';
  jsx=jsx.replace(/      \{\/\* Bots: every changed field[\s\S]*?(?=      \{\/\* Content diff)/,'').replace(/<Link href=\{`\/@\$\{changeRequest.author.username\}`\}[^>]*>([\s\S]*?)<\/Link>/,'<span className="font-medium">{changeRequest.author.name}</span>');
  const statuses=s.slice(s.indexOf('  const statusConfig'),s.indexOf('  const isBot'));
  return {loader:'tsx',resolveDir:here,contents:common+`import {Badge} from '@/components/ui/badge';import {Avatar,AvatarImage,AvatarFallback} from '@/components/ui/avatar';import {DiffView} from '@/components/ui/diff-view';import {ChangeRequestActions} from '@/components/prompts/change-request-actions';import {formatDistanceToNow} from 'holm-review-time';export default function Detail({t,locale,changeRequest,promptId,basePath,backLabel}){const isPromptOwner=changeRequest.canReview,isBot=false,isClassifier=false,hasTitleChange=changeRequest.proposedTitle&&changeRequest.originalTitle!==changeRequest.proposedTitle;${statuses}${jsx.replace(/changeRequest.prompt.type === "SKILL" \? \([\s\S]*?\) : \(/,'(')}`};
 });
 b.onLoad({filter:/\/prompts\/change-request-(form|actions)\.tsx$/},async({path:file})=>{
  let s=await pinned(file,path.basename(file));const form=file.endsWith('-form.tsx');
  if(form)s=s.replace('promptType, structuredFormat, basePath }','promptType, structuredFormat, basePath, baseRevision }').replace('const textareaRef =','const [receipt]=useState(()=>crypto.randomUUID());\n  const textareaRef =');
  s=s.replace('headers: { "Content-Type": "application/json" },',`referrerPolicy:'strict-origin',headers: { 'Content-Type':'application/json','X-Member':identity?.member?.id||'',${form?"'If-Match':String(baseRevision),'Idempotency-Key':receipt":''} },`);
  if(!form)s=s.replace('router.refresh();','location.reload();');
  return {loader:'tsx',resolveDir:path.dirname(file),contents:s+'\nimport {identity} from "holm-review-identity";'};
 });
 b.onResolve({filter:/^holm-review-identity$/},()=>({path:path.join(here,'ui/identity.ts')}));
 b.onResolve({filter:/^holm-review-time$|^@\/lib\/date$/},a=>a.path==='holm-review-time'||a.importer.endsWith('/change-request-list.tsx')?{path:'time',namespace:'review-bridge'}:undefined);
 b.onResolve({filter:/^@\/components\/prompts\/skill-(editor|diff-viewer)$/},a=>a.importer.endsWith('/change-request-form.tsx')?{path:'unsupported',namespace:'review-bridge'}:undefined);
 b.onLoad({filter:/.*/,namespace:'review-bridge'},({path})=>({contents:path==='time'?`export function formatDistanceToNow(date,locale){const mins=Math.round((Date.parse(date)-Date.now())/60000);return new Intl.RelativeTimeFormat(locale,{numeric:'auto'}).format(Math.abs(mins)<60?mins:Math.round(mins/60),Math.abs(mins)<60?'minute':'hour')}`:`export function SkillEditor(){throw Error('TEXT only')}export const SkillDiffViewer=SkillEditor;`}));
 // Upstream's LCS matrix is quadratic. Show whole before/after runs for large edits.
 b.onLoad({filter:/\/ui\/diff-view\.tsx$/},async({path:file})=>{const s=await fs.readFile(file,'utf8'),marker='  const dp: number[][] =';if(!s.includes(marker))throw Error('Review diff memory bound');return {loader:'tsx',resolveDir:path.dirname(file),contents:s.replace(marker,`  if((m+1)*(n+1)>250000)return original===modified?[{type:'unchanged',text:original}]:[{type:'removed',text:original},{type:'added',text:modified}];\n${marker}`)};});
}

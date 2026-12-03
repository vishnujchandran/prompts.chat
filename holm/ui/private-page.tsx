import React,{useEffect,useMemo,useState} from 'react';
import {useTranslations} from 'use-intl';
import {Info,Edit,History,Lock} from 'lucide-react';
import {Button} from '@/components/ui/button';
import {Alert,AlertDescription} from '@/components/ui/alert';
import {Tabs,TabsList,TabsTrigger,TabsContent} from '@/components/ui/tabs';
import {PromptForm} from '@/components/prompts/prompt-form';
import {InteractivePromptContent} from '@/components/prompts/interactive-prompt-content';
import {identity} from './identity';
import {useCatalog} from './library';
import {beginEdit,privateRead} from './private-io';

function usePrivateResource(path:string){
 const [value,setValue]=useState(null),[error,setError]=useState(''),[attempt,setAttempt]=useState(0);
 useEffect(()=>{let current=true;setValue(null);setError('');privateRead(path).then(v=>{if(current)setValue(v)},e=>{if(current)setError(e.message)});return()=>{current=false}},[path,attempt]);
 return {value,waiting:error?<p role="alert">{error} <button onClick={()=>setAttempt(n=>n+1)}>Retry</button></p>:<p role="status">Loading…</p>};
}
function Editor({doc}:{doc?:any}){
 const t=useTranslations('prompts'),{entries}=useCatalog();
 const [ready,setReady]=useState(false);useEffect(()=>{beginEdit(doc?.revision);setReady(true)},[doc?.revision]);
 const [categories,tags]=useMemo(()=>{const cats=new Map(),labels=new Map();for(const p of entries){if(p.category)cats.set(p.category.id,{...p.category,parentId:null});for(const tag of p.tags||[])labels.set(tag.id,tag);}const sorted=m=>[...m.values()].sort((a,b)=>a.name.localeCompare(b.name));return [sorted(cats),sorted(labels)]},[entries]);
 return <section className="container max-w-3xl py-8">{!doc&&<Alert className="mb-6"><Info/><AlertDescription>Prompts start private. Turn off Private and save to share the current text with approved members of this organization. Previous versions remain visible only to you.</AlertDescription></Alert>}{doc?.visibilityNeedsReview&&<p role="alert">The last visibility change did not finish. Review the Private switch before saving again.</p>}{ready&&<PromptForm mode={doc?'edit':'create'} promptId={doc?.id} initialData={doc||{isPrivate:true,type:'TEXT'}} categories={categories} tags={tags}/>}</section>;
}
function HistoryPanel({doc}){
 const [page,setPage]=useState(1),{value,waiting}=usePrivateResource(`/api/prompts/${doc.id}/versions?page=${page}`),t=useTranslations('prompts');
 return <section className="space-y-4"><h2 className="text-base font-semibold">{t('versionHistory')}</h2>{value?<>{value.versions.map(v=><details className="border rounded-lg p-4" key={v.version}><summary className="cursor-pointer">v{v.version} · {v.changeNote}</summary><time className="text-xs text-muted-foreground" dateTime={v.createdAt}>{new Date(v.createdAt).toLocaleString()}</time><pre className="whitespace-pre-wrap break-words mt-2">{v.content}</pre></details>)}{page>1&&<Button onClick={()=>setPage(page-1)}>Previous</Button>}{value.more&&<Button onClick={()=>setPage(page+1)}>Next</Button>}</>:waiting}</section>;
}
function Existing({id,edit}){
 const {value:doc,waiting}=usePrivateResource('/api/prompts/'+id),t=useTranslations('prompts');
 if(!doc)return <section className="container py-8">{waiting}</section>;
 if(edit)return <Editor doc={doc}/>;
 return <article className="container max-w-4xl py-8"><h1 className="text-3xl font-bold">{doc.title}</h1><p className="text-muted-foreground my-2">{doc.description}</p><p className="flex items-center gap-2 text-sm mb-4"><Lock className="size-4"/>{doc.published?<a className="underline" href={'/prompts/'+doc.releaseKey}>View organization prompt</a>:'Private'} · {identity.member.name}</p><Tabs defaultValue="content"><div className="flex flex-wrap items-center justify-between gap-2 mb-4"><TabsList><TabsTrigger value="content">{t('promptContent')}</TabsTrigger><TabsTrigger value="versions"><History/>{t('versions')} {doc.version}</TabsTrigger></TabsList><Button asChild size="sm" variant="outline"><a href={`/prompts/${id}/edit`}><Edit/>{t('edit')}</a></Button></div><TabsContent value="content"><InteractivePromptContent content={doc.content} title={t('promptContent')} promptType="TEXT" promptTitle={doc.title}/></TabsContent><TabsContent value="versions"><HistoryPanel doc={doc}/></TabsContent></Tabs></article>;
}
function OwnPrompts(){const [page,setPage]=useState(1),{value,waiting}=usePrivateResource('/api/me/prompts?page='+page);return <section className="container max-w-4xl py-8 space-y-4"><h1 className="text-2xl font-semibold">My prompts</h1><a className="underline" href="/prompts/new">Create Prompt</a>{value?<><ul>{value.prompts.map(p=><li key={p.id} className="border-b py-3"><a href={'/prompts/'+p.id}>{p.title}</a></li>)}</ul>{!value.prompts.length&&<p>No prompts yet.</p>}{page>1&&<Button onClick={()=>setPage(page-1)}>Previous</Button>}{value.more&&<Button onClick={()=>setPage(page+1)}>Next</Button>}</>:waiting}</section>}
export function PrivatePage({path}){
 if(!identity?.member)return <section className="container py-8"><h1>Sign in required</h1>{identity?.login?<Button asChild><a href={identity.login}>Sign in</a></Button>:<p>A Holm member session is required.</p>}</section>;
 if(path==='/me/prompts')return <OwnPrompts/>;
 if(path==='/prompts/new')return <Editor/>;
 return <Existing id={path.split('/')[2]} edit={path.endsWith('/edit')}/>;
}

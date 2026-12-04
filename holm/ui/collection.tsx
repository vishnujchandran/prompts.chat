import React,{useEffect,useMemo,useState} from 'react';
import {useTranslations} from 'use-intl';
import {ArrowRight,Bookmark,Check,Sparkles} from 'lucide-react';
import {Button} from '@/components/ui/button';
import {Cards,useCatalog} from './library';
import {PagePending} from './page-placeholder';
import {identity} from './identity';
async function collection(query='',method='GET',id?:string){
  if(!identity?.member)throw Error('Sign in to access your collection.');
  const res=await fetch('/api/collection'+query,{method,credentials:'same-origin',cache:'no-store',referrerPolicy:'strict-origin',headers:{'X-Member':identity.member.id,...(method==='POST'?{'Content-Type':'application/json'}:{})},body:method==='POST'?JSON.stringify({promptId:id}):undefined});
  if(!res.ok)throw Error(res.status===401||res.status===403?'Your session changed. Reload before continuing.':'Collection unavailable. Try again.');return res.json();
}
export function BookmarkButton({id}:{id:string}){
 const t=useTranslations('collection'),[saved,setSaved]=useState<boolean|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[attempt,retry]=useState(0);
 useEffect(()=>{let active=true;if(identity?.member)collection('?promptId='+id).then(data=>{if(active)setSaved(data.saved)},e=>{if(active)setError(e.message)});return()=>{active=false}},[id,attempt]);
 async function toggle(){if(busy)return;setBusy(true);setError('');try{const data=await collection(saved?'?promptId='+id:'',saved?'DELETE':'POST',id);setSaved(data.saved)}catch(e){setError(e.message)}finally{setBusy(false)}}
 if(!identity?.member)return <Button asChild={!!identity?.login} disabled={!identity?.login} variant="outline" size="sm">{identity?.login?<a href={identity.login}><Bookmark/>{t('addToCollection')}</a>:<span>{t('addToCollection')}</span>}</Button>;
 return <div><Button disabled={busy||saved===null} variant={saved?'secondary':'outline'} size="sm" onClick={toggle}>{saved?<Check/>:<Bookmark/>}{t(saved?'inCollection':'addToCollection')}</Button>{error&&<p role="alert">{error} <button onClick={()=>{setError('');retry(x=>x+1)}}>Retry</button></p>}</div>;
}
export function CollectionPage(){
 const t=useTranslations('collection'),catalog=useCatalog(),[ids,setIds]=useState<string[]>([]),[cursor,setCursor]=useState<string|null>(null),[busy,setBusy]=useState(true),[error,setError]=useState('');
 async function load(after:string|null){setBusy(true);setError('');try{const page=await collection(after?'?cursor='+encodeURIComponent(after):'');setIds(prev=>after?[...new Set([...prev,...page.ids])]:page.ids);setCursor(page.cursor)}catch(e){setError(e.message)}finally{setBusy(false)}}
 useEffect(()=>{if(identity?.member)load(null)},[]);
 const rows=useMemo(()=>{const byId=new Map(catalog.entries.map(p=>[p.id,p]));return ids.map(id=>byId.get(id)).filter(Boolean)},[catalog,ids]);
 if(identity?.member&&busy&&!ids.length&&!error)return <PagePending/>;
 return <section className="container py-6"><div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6"><div><h1 className="text-lg font-semibold">{t('title')}</h1><p className="text-sm text-muted-foreground">{t('description')}</p></div><div className="flex gap-2"><Button asChild variant="outline" size="sm"><a href="/prompts">{t('browsePrompts')}<ArrowRight/></a></Button><Button asChild variant="outline" size="sm"><a href="/discover"><Sparkles/>{t('discover')}</a></Button></div></div>
 {!identity?.member?(identity?.login?<a href={identity.login}>Sign in</a>:<p>Account unavailable.</p>):<>{rows.length>0&&<Cards rows={rows}/>} {error?<p role="alert">{error} <button onClick={()=>load(cursor)}>Retry</button></p>:busy?<p role="status">Loading…</p>:!rows.length&&!cursor?<div className="text-center py-12 border rounded-lg bg-muted/30"><Bookmark className="h-10 w-10 text-muted-foreground mx-auto mb-3"/><h2 className="font-medium mb-1">{t('emptyTitle')}</h2><p className="text-sm text-muted-foreground mb-4">{t('emptyDescription')}</p><Button variant="outline" size="sm" asChild><a href="/prompts">{t('browsePrompts')}</a></Button></div>:cursor?<Button onClick={()=>load(cursor)}>Show more</Button>:null}</>}
 </section>;
}

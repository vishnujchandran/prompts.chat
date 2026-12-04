import React,{useEffect,useState} from 'react';
import {BotForm} from '@/components/bots/bot-form';
import {BotTeamForm} from '@/components/bots/teams/bot-team-form';
import {getBotUrl} from '@/lib/urls';
import {useCatalog} from './library';
import {identity} from './identity';
import {TeamDetailPage} from './team-routes';
import {PagePending} from './page-placeholder';

export function LocalBotPage({team,recordKey,edit=false}:{team:boolean;recordKey?:string;edit?:boolean}){
 const {categories=[],tags=[]}=useCatalog(),[doc,setDoc]=useState<any>(null),[error,setError]=useState('');
 const base=team?'/bots/teams':'/bots', kind=team?'team':'bot';
 useEffect(()=>{if(!recordKey)return;const controller=new AbortController();fetch('/api'+base+'/'+encodeURIComponent(recordKey),{signal:controller.signal,cache:'no-store'}).then(async r=>{if(!r.ok)throw Error(r.status===404?'Not found':'Could not load '+kind);setDoc(await r.json())}).catch(e=>{if(!controller.signal.aborted)setError(e.message)});return()=>controller.abort()},[recordKey,base]);
 if(error)return <section className="container py-8"><h1>{error}</h1><a href={base}>Back to directory</a></section>;
 if(recordKey&&!doc)return <PagePending rows/>;
 const form=!recordKey||edit,opts={categories:categories.map(c=>({...c,parentId:null})),tags};
 if(form&&(!identity?.member||(edit&&!doc.canEdit)))return <section className="container py-8"><h1>{identity?.member?'Only the owner can edit this '+kind:'Sign in required'}</h1>{identity?.login&&<a href={identity.login}>Sign in</a>}</section>;
 if(team&&!form)return <TeamDetailPage doc={doc}/>;
 const path=doc&&(team?base+'/'+doc.slug:getBotUrl(doc.id,doc.slug));
 return <section className="container max-w-3xl py-8 space-y-5"><a className="text-sm underline" href={base}>← {team?'Teams':'Bots'}</a>
  {form?<><h1 className="text-2xl font-semibold">{edit?'Edit':'Create'} {kind}</h1>{team?<BotTeamForm {...opts} team={doc?{...doc.input,description:doc.description||'',categoryId:doc.input.categoryId||undefined,slug:doc.slug,members:doc.members.map(m=>({...m,role:m.role||'',description:m.description||''})),revision:doc.revision}:undefined}/>:<>{edit&&<p className="text-sm text-muted-foreground">This bot’s visibility is fixed after creation in this adapter.</p>}<BotForm {...opts} mode={edit?'edit':'create'} botId={doc?.id} initialData={doc?{...doc.input,config:doc.config,revision:doc.revision}:undefined}/></>}</>:
  <><h1 className="text-2xl font-semibold">{doc.title}</h1><p>{doc.description}</p><p className="text-sm text-muted-foreground">{doc.isPrivate?'Private · ':''}{doc.author}</p>{doc.canEdit&&<a className="underline" href={path+'/edit'}>Edit {kind}</a>}
  <h2 className="text-lg font-semibold">Instructions</h2><pre className="whitespace-pre-wrap break-words">{doc.content}</pre>
  </>}
 </section>;
}

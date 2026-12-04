import React,{useEffect,useState} from 'react';
import {useTranslations} from 'use-intl';
import {ChangeRequestList} from '@/components/prompts/change-request-list';
import {identity} from './identity';
export function useRecord(url:string){
 const [value,setValue]=useState(null),[error,setError]=useState('');
 useEffect(()=>{const c=new AbortController();fetch(url,{cache:'no-store',signal:c.signal}).then(async r=>{if(!r.ok)throw Error(r.status===404?'Prompt or change request not found.':'Could not load change requests.');return r.json()}).then(v=>{if(!c.signal.aborted)setValue(v)},e=>{if(!c.signal.aborted)setError(e.message)});return()=>c.abort()},[url]);return {value,error};
}
export function ReviewPanel({id,owner}){
 const t=useTranslations('changeRequests'),p=useTranslations('prompts'),base='/prompts/'+id,{value,error}=useRecord('/api'+base+'/changes');
 return <section className="container max-w-4xl py-6 space-y-3">{!owner&&identity?.member&&<a className="underline" href={base+'/changes/new'}>{p('createChangeRequest')}</a>}{error&&<p role="alert">{error}</p>}{value?.changes.length>0&&<><h2 className="text-lg font-semibold">{t('title')}</h2><ChangeRequestList changeRequests={value.changes} basePath={base}/></>}</section>;
}

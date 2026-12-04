import React from 'react';
import {useLocale,useTranslations} from 'use-intl';
import Create from 'holm-review/create';import Detail from 'holm-review/detail';
import {useRecord} from './review-panel';
import {identity} from './identity';import {PagePending} from './page-placeholder';
export function ReviewPage({id,change}){
 const t=useTranslations('changeRequests'),locale=useLocale(),base='/prompts/'+id,create=change==='new';
 const {value,error}=useRecord(create?'/api/published/'+id:'/api'+base+'/changes/'+change);
 if(error||value&&create&&!value.reviewRevision)return <section className="container py-6"><h1>{error||'Prompt not found.'}</h1></section>;
 if(!value)return <PagePending/>;
 if(create){if(!identity?.member||value.editKey)return <section className="container py-6"><a href={identity?.login||base}>{identity?.member?t('backToPrompt'):'Sign in'}</a></section>;return <Create t={t} prompt={{...value,type:'TEXT'}} id={id}/>;}
 return <Detail t={t} locale={locale} changeRequest={{...value,prompt:{title:value.promptTitle,type:'TEXT'}}} promptId={id} basePath={base} backLabel={t('backToPrompt')}/>;
}

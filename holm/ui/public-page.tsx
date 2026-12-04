import React,{useEffect,useState} from 'react';
import {PagePending} from './page-placeholder';
import {Detail,type Catalog} from './library';

import {ReviewPanel} from './review-panel';
function addTerms(catalog:Catalog, rows:any[]){
  const categories=new Map((catalog.categories||[]).map(t=>[t.id,t])),tags=new Map((catalog.tags||[]).map(t=>[t.id,t]));
  for(const row of catalog.entries){if(row.category)categories.set(row.category.id,row.category);for(const t of row.tags||[])tags.set(t.id,t);}
  return rows.map(row=>({...row,category:categories.get(row.categoryId),tags:(row.tagIds||[]).map(id=>tags.get(id)).filter(Boolean)}));
}
export async function includePublications(catalogRequest:Promise<Catalog>):Promise<Catalog>{
  const [catalog,rows]=await Promise.all([catalogRequest,publicationRows()]);
  return rows.length?{...catalog,entries:[...addTerms(catalog,rows),...catalog.entries]}:catalog;
}
async function publicationRows(){
  // Read summaries only. Bodies are fetched when cards/details are opened, not cached on disk.
  const byId=new Map();
  for(let page=1;page<=10;page++){
    const res=await fetch('/api/published?page='+page,{cache:'no-store'});
    if(!res.ok)throw Error('Published catalog unavailable');
    const data=await res.json();for(const row of data.rows)byId.set(row.id,row);
    if(!data.more)return [...byId.values()];
  }
  throw Error('Public index exceeds its supported bound');
}
export function PublicPage({id,catalog}:{id:string;catalog:Catalog}){
  const [row,setRow]=useState(null),[error,setError]=useState('');
  useEffect(()=>{let active=true;fetch('/api/published/'+id,{cache:'no-store'}).then(async res=>{
    if(!res.ok)throw Error(res.status===404?'Prompt not found.':'Unable to load this prompt.');return (await res.json());
  }).then(data=>{if(active)setRow(addTerms(catalog,[data])[0])},e=>{if(active)setError(e.message)});return()=>{active=false}},[id,catalog]);
  if(!row&&!error)return <PagePending rows/>;
  if(!row)return <section className="container py-8"><h1>{error}</h1><a href="/prompts">Browse prompts</a></section>;
  return <><Detail p={row}/>{row.editKey&&<nav className="container max-w-4xl mb-6 flex gap-4"><a className="underline" href={'/prompts/'+row.editKey+'/edit'}>Edit Prompt</a><a className="underline" href={'/prompts/'+row.editKey}>My version history</a></nav>}{row.reviewRevision&&<ReviewPanel id={id} owner={!!row.editKey}/>}</>;
}

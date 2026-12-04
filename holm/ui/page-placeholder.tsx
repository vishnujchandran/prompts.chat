import React from 'react';
import {Skeleton} from '@/components/ui/skeleton';
import {HeaderPlaceholder} from './landing-placeholder';
import strings from '../en.json';

// The same layout is used in the pre-rendered document and during route data fetches.
// Once React mounts, the real site header occupies the first 3rem of the viewport.
export function PagePlaceholder({rows=false,header=false}:{rows?:boolean;header?:boolean}) {
  return <div className="page-placeholder" data-layout={rows?'rows':'grid'}>
    {header&&<HeaderPlaceholder/>}
    <div className="container space-y-4 py-6">
      <Skeleton className="h-8 w-40"/><Skeleton className="h-5 w-2/3 max-w-lg"/>
      <div className={rows?'grid gap-3':'grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3'}>
        {Array.from({length:rows?10:12},(_,i)=>rows?
          <div key={i} className="flex items-center gap-4 border-b py-3"><Skeleton className="size-10 shrink-0 rounded-full"/><div className="flex-1 space-y-2"><Skeleton className="h-5 w-1/3"/><Skeleton className="h-3 w-2/3"/></div><Skeleton className="h-6 w-14"/></div>:
          <div key={i} className="space-y-3 rounded-lg border p-4"><Skeleton className="h-6 w-2/3"/><Skeleton className="h-4 w-full"/><Skeleton className="h-4 w-3/4"/><Skeleton className="h-5 w-20 rounded-full"/></div>)}
      </div>
    </div>
  </div>;
}
export function PagePending({rows=false}:{rows?:boolean}) {
  return <div className="prompt-loading" role="status"><span className="sr-only">{strings.loading}</span><div aria-hidden="true"><PagePlaceholder rows={rows}/></div></div>;
}

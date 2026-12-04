import React from 'react';
import {Skeleton} from '@/components/ui/skeleton';
import {HeaderPlaceholder} from './landing-placeholder';

// Pre-rendered only for the three directory indexes, never their detail pages.
export function DirectoryPlaceholder({kind}:{kind:'teams'|'bots'|'skills'}) {
  return <div className="min-h-screen w-full" data-loading-page={kind}>
    <HeaderPlaceholder/>
    <div className="container space-y-4 py-6">
      <Skeleton className="h-8 w-24"/>
      <Skeleton className="h-[42px] w-full max-w-md"/>
      <Skeleton className="h-6 w-20"/>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {Array.from({length:18},(_,i)=><div key={i} className={kind==='teams'?'flex gap-3 rounded-md border p-3':'flex gap-3 rounded-md border p-4'}>
          {kind==='teams'&&<Skeleton className="size-9 shrink-0"/>}
          <div className="min-w-0 flex-1 space-y-2"><Skeleton className="h-5 w-2/3"/><Skeleton className="h-3 w-full"/><Skeleton className="h-3 w-4/5"/>
            {kind==='skills'&&<Skeleton className="h-4 w-3/4"/>}
            <Skeleton className={kind==='teams'?'h-3 w-20':'mt-4 h-5 w-24 rounded-full'}/>
          </div>
        </div>)}
      </div>
    </div>
  </div>;
}

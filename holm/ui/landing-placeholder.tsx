// Build-time markup only. Keep the dimensions aligned with the self-host header,
// hero and discovery grid without rendering account data or interactive controls.
import React from 'react';
import {Skeleton} from '@/components/ui/skeleton';

export function HeaderPlaceholder(){
  return <div className="border-b"><div className="container flex h-12 items-center gap-4">
      <Skeleton className="size-5"/><Skeleton className="h-4 w-24"/>
      <div className="hidden items-center gap-6 md:flex">{[0,1,2,3].map(i=><Skeleton key={i} className="h-3 w-14"/>)}</div>
      <Skeleton className="ms-auto size-8 rounded-full"/>
    </div></div>;
}

export function LandingPlaceholder(){
  return <div className="min-h-screen w-full" data-loading-page="home">
    <HeaderPlaceholder/>
    <div className="relative overflow-hidden border-b py-12 md:py-16">
      <div className="pointer-events-none absolute inset-y-0 end-0 hidden w-1/2 overflow-hidden md:block"><img alt="" src="/logo.svg" width="800" height="800" className="absolute top-1/2 -end-20 w-[150%] -translate-y-1/2 opacity-10"/></div>
      <div className="container relative"><div className="max-w-2xl lg:max-w-xl xl:max-w-2xl">
        <Skeleton className="h-8 w-2/3 max-w-sm md:h-12"/>
        <div className="mt-6 max-w-xl space-y-3"><Skeleton className="h-4 w-full"/><Skeleton className="h-4 w-3/4"/></div>
        <Skeleton className="mt-10 h-10 w-36"/>
      </div></div>
    </div>
    <div className="container py-12"><Skeleton className="mb-6 h-7 w-56"/>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">{Array.from({length:6},(_,i)=><div key={i} className="space-y-4 rounded-lg border p-5">
        <Skeleton className="h-5 w-2/3"/><Skeleton className="h-4 w-full"/><Skeleton className="h-4 w-5/6"/><Skeleton className="mt-6 h-6 w-24 rounded-full"/>
      </div>)}</div>
    </div>
  </div>;
}

import React from 'react';
import {Skeleton} from '@/components/ui/skeleton';
import strings from '../en.json';

export function BodyPlaceholder(){return <div className="space-y-3 rounded-lg border p-4"><Skeleton className="h-4 w-3/4"/><Skeleton className="h-4 w-full"/><Skeleton className="h-4 w-2/3"/></div>}
export function Pending({cards}:{cards?:number}){return <div role="status" className="prompt-loading"><span className="sr-only">{cards===undefined?strings.loadingBody:strings.loading}</span><div aria-hidden="true" className={cards===undefined?'':'grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3'}>{Array.from({length:cards===undefined?1:Math.min(cards,12)},(_,i)=><BodyPlaceholder key={i}/>)}</div></div>}

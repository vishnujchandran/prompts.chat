import React,{Suspense} from 'react';
import {TeamDirectory as Index,TeamDetailPage as Detail} from './teams';
import {PagePending} from './page-placeholder';
// Keep the small directory layout in the entry. The graph engine and detail
// renderer are separately lazy; an empty directory should not flash a second shell.
export const TeamDirectory=props=><Suspense fallback={<PagePending/>}><Index {...props}/></Suspense>;
export const TeamDetailPage=props=><Suspense fallback={<PagePending/>}><Detail {...props}/></Suspense>;

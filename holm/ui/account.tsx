import React from 'react';
import { CircleUserRound } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuItem, DropdownMenuTrigger, DropdownMenuContent } from '@/components/ui/dropdown-menu';
import { identity } from './identity';
export function GuestAccount(){return <DropdownMenu><DropdownMenuTrigger asChild><Button variant="ghost" size="icon" className="h-8 w-8" aria-label="Holm account"><CircleUserRound/></Button></DropdownMenuTrigger><DropdownMenuContent align="end">{identity?.login?<DropdownMenuItem asChild><a href={identity.login}>Sign in</a></DropdownMenuItem>:identity?.preview?<DropdownMenuItem disabled>Sign-in requires a Holm node</DropdownMenuItem>:<DropdownMenuItem onSelect={()=>location.reload()}>Account unavailable · Retry</DropdownMenuItem>}</DropdownMenuContent></DropdownMenu>}
export function MemberAccountItem(){return identity?.account?<DropdownMenuItem asChild><a href={identity.account}>Account</a></DropdownMenuItem>:null;}

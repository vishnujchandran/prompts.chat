import React from 'react';
import { CircleUserRound } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { DropdownMenu, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger, DropdownMenuContent } from '@/components/ui/dropdown-menu';
import { identity } from './identity';

function AccountAvatar({ className = 'h-6 w-6' }: { className?: string }) {
  const member = identity?.member;
  const initial = member?.name?.trim()?.charAt(0)?.toUpperCase() || 'U';
  return <Avatar className={className}><AvatarImage src={member?.picture || undefined} alt={member?.name || 'Holm account'} /><AvatarFallback className="text-xs">{initial}</AvatarFallback></Avatar>;
}

export function GuestAccount(){
  const member=identity?.member;
  return <DropdownMenu><DropdownMenuTrigger asChild><Button variant="ghost" size="icon" className="h-8 w-8" aria-label="Holm account">{member?<AccountAvatar/>:<CircleUserRound/>}</Button></DropdownMenuTrigger><DropdownMenuContent align="end" className="w-56">{member?<><DropdownMenuLabel className="font-normal"><div className="flex items-center gap-3"><AccountAvatar className="h-9 w-9"/><div className="min-w-0"><p className="truncate text-sm font-medium leading-none">{member.name||'Member'}</p><p className="mt-1 truncate text-xs leading-none text-muted-foreground">Holm account</p></div></div></DropdownMenuLabel><DropdownMenuSeparator/>{identity?.account&&<DropdownMenuItem asChild><a href={identity.account}>Account settings</a></DropdownMenuItem>}</>:identity?.login?<DropdownMenuItem asChild><a href={identity.login}>Sign in</a></DropdownMenuItem>:identity?.preview?<DropdownMenuItem disabled>Sign-in requires a Holm node</DropdownMenuItem>:<DropdownMenuItem onSelect={()=>location.reload()}>Account unavailable · Retry</DropdownMenuItem>}</DropdownMenuContent></DropdownMenu>
}
export function MemberAccountItem(){return identity?.account?<DropdownMenuItem asChild><a href={identity.account}>Account</a></DropdownMenuItem>:null;}

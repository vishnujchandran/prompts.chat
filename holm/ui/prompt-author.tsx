import React from 'react';
import { BadgeCheck } from 'lucide-react';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { cn } from '@/lib/utils';
import { handleFor } from './profile';

export interface PromptAuthorData {
  username: string;
  name?: string | null;
  avatar?: string | null;
  verified?: boolean;
}

interface PromptAuthorProps {
  author: PromptAuthorData;
  size?: 'sm' | 'md';
  className?: string;
}

export function PromptAuthor({ author, size = 'sm', className }: PromptAuthorProps) {
  const label = author.name || author.username || 'Member';
  const handle = handleFor(author.username || author.name);
  const initial = label.charAt(0).toUpperCase();
  return (
    <a
      href={`/@${handle}`}
      className={cn(
        'flex min-w-0 items-center text-muted-foreground hover:text-foreground',
        size === 'sm' ? 'gap-1.5' : 'gap-2 text-sm',
        className
      )}
      title={label}
    >
      <Avatar className={size === 'sm' ? 'h-4 w-4' : 'h-5 w-5'}>
        <AvatarImage src={author.avatar || undefined} alt={label} />
        <AvatarFallback className={size === 'sm' ? 'text-[8px]' : 'text-[10px]'}>{initial}</AvatarFallback>
      </Avatar>
      <span className="truncate">@{handle}</span>
      {author.verified && <BadgeCheck className={cn('shrink-0 text-primary', size === 'sm' ? 'h-3 w-3 mt-0.5' : 'h-3.5 w-3.5')} />}
    </a>
  );
}

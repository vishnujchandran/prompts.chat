import React, { useMemo, useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { cn } from '@/lib/utils';

export type McpResource = 'prompts' | 'skills' | 'bots' | 'teams';

export function McpIcon({ className }: { className?: string }) {
  return <><img src="/mcp.svg" alt="" className={cn(className, 'dark:hidden')} /><img src="/mcp-dark.svg" alt="" className={cn(className, 'hidden dark:block')} /></>;
}

function resourceHint(resource: McpResource) {
  if (resource === 'bots') return 'Public bot discovery works anonymously. Signed-in connections can list, create and update bots for the authorized Holm account.';
  if (resource === 'teams') return 'Public team discovery works anonymously. Signed-in connections can list, create and update bot teams for the authorized Holm account.';
  if (resource === 'skills') return 'Public skill discovery works anonymously. Signed-in connections can list, create, update, publish, withdraw and delete skills for the authorized Holm account. Multi-file .skill package export is not enabled yet.';
  return 'Public prompt discovery works anonymously. Signed-in connections can create, update, publish, withdraw and delete prompts for the authorized Holm account.';
}

export function McpServerPopup({ resource = 'prompts' }: { initialUsers?: string[]; initialCategories?: string[]; initialTags?: string[]; baseUrl?: string; showOfficialBranding?: boolean; resource?: McpResource }) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const mcpUrl = useMemo(() => typeof window === 'undefined' ? '/_holm/mcp' : `${window.location.origin}/_holm/mcp`, []);
  const json = useMemo(() => JSON.stringify({ mcpServers: { 'prompt-library': { url: mcpUrl } } }, null, 2), [mcpUrl]);
  async function copy(value: string) {
    await navigator.clipboard.writeText(value);
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  }
  return <Popover modal open={open} onOpenChange={setOpen}>
    <PopoverTrigger asChild>
      <Button variant="outline" size="sm" className="h-8 gap-1.5">
        <McpIcon className="h-4 w-4" />
        <span className="hidden sm:inline">MCP Server</span>
      </Button>
    </PopoverTrigger>
    <PopoverContent align="end" className="w-[calc(100vw-2rem)] sm:w-[480px] p-3" sideOffset={8} collisionPadding={16}>
      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <McpIcon className="h-4 w-4" />
          <h3 className="text-sm font-semibold">Holm MCP Server</h3>
        </div>
        <p className="text-[11px] text-muted-foreground">Connect an MCP-capable client to this self-hosted Holm app. Holm serves MCP natively at <code className="font-mono">/_holm/mcp</code>.</p>
        <div className="space-y-1">
          <p className="text-[11px] font-medium">Server URL</p>
          <div className="relative rounded-md bg-muted p-2 pr-9 font-mono text-[11px]" dir="ltr">
            <span className="block overflow-x-auto whitespace-nowrap">{mcpUrl}</span>
            <Button variant="ghost" size="sm" className="absolute right-1 top-1 h-6 w-6 p-0" onClick={() => copy(mcpUrl)}>{copied ? <Check className="h-3 w-3 text-green-500"/> : <Copy className="h-3 w-3"/>}</Button>
          </div>
        </div>
        <div className="space-y-1">
          <p className="text-[11px] font-medium">Example config</p>
          <div className="relative rounded-md bg-muted p-2 pr-9 font-mono text-[11px]" dir="ltr">
            <pre className="max-h-36 overflow-auto whitespace-pre">{json}</pre>
            <Button variant="ghost" size="sm" className="absolute right-1 top-1 h-6 w-6 p-0" onClick={() => copy(json)}>{copied ? <Check className="h-3 w-3 text-green-500"/> : <Copy className="h-3 w-3"/>}</Button>
          </div>
        </div>
        <p className="border-t pt-2 text-[11px] text-muted-foreground">{resourceHint(resource)}</p>
      </div>
    </PopoverContent>
  </Popover>;
}

import React, { useMemo, useState } from 'react';
import { Check, Code2, Copy, Download, ExternalLink, Github, Heart, LifeBuoy, MessageCircleQuestion, Sparkles, Workflow } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Cards, useCatalog } from './library';
import { McpServerPopup } from './holm-mcp-popup';

function Shell({ title, description, children }: { title: string; description: string; children: React.ReactNode }) {
  return <section className="container max-w-5xl py-10"><div className="mb-8 max-w-3xl"><h1 className="text-2xl font-bold tracking-tight mb-2">{title}</h1><p className="text-muted-foreground">{description}</p></div>{children}</section>;
}

export function AboutPage() {
  return <Shell title="About prompts.chat" description="prompts.chat is an open prompt library for discovering, sharing, and self-hosting useful AI prompts, bots, and agent workflows.">
    <div className="grid gap-4 md:grid-cols-3">
      <div className="rounded-lg border p-5"><Sparkles className="mb-3 h-5 w-5 text-primary"/><h2 className="font-semibold">Community prompt library</h2><p className="mt-2 text-sm text-muted-foreground">Browse practical prompts and adapt them for ChatGPT, Claude, Gemini, coding agents, and local workflows.</p></div>
      <div className="rounded-lg border p-5"><Heart className="mb-3 h-5 w-5 text-primary"/><h2 className="font-semibold">Open and self-hostable</h2><p className="mt-2 text-sm text-muted-foreground">This Holm package runs as a self-hosted prompt library with local member accounts and app-owned storage.</p></div>
      <div className="rounded-lg border p-5"><Github className="mb-3 h-5 w-5 text-primary"/><h2 className="font-semibold">Open source roots</h2><p className="mt-2 text-sm text-muted-foreground">The upstream project evolved from Awesome ChatGPT Prompts into a broader platform for prompts, bots, skills, and APIs.</p></div>
    </div>
  </Shell>;
}

const faqs = [
  ['What is a prompt?', 'A prompt is an instruction or structured input that guides an AI model toward a useful response.'],
  ['Can I use these prompts commercially?', 'The original public prompt dataset is distributed under permissive terms. Check local operator policy for content created on this Holm instance.'],
  ['Can I self-host this?', 'Yes. This deployment is the Holm self-hosted adapter for prompts.chat.'],
  ['Why is this not identical to hosted prompts.chat?', 'Holm uses local app storage, native Holm auth, and a static-plus-Fetch runtime instead of the hosted PostgreSQL/Next.js deployment.']
];
export function SupportPage() {
  const [title,setTitle]=useState(''),[body,setBody]=useState('');
  const href='https://github.com/f/prompts.chat/issues/new?'+new URLSearchParams({title:title||'Support Request',body:body||'Please describe your issue or question here...'});
  return <Shell title="Support" description="Find answers to common questions or open an issue for help with prompts.chat.">
    <div className="grid gap-8 lg:grid-cols-[1fr_22rem]">
      <section><h2 className="mb-4 flex items-center gap-2 text-lg font-semibold"><MessageCircleQuestion className="h-5 w-5"/>Frequently Asked Questions</h2><div className="rounded-lg border px-4">{faqs.map(([q,a])=><details key={q} className="border-b py-4 last:border-b-0"><summary className="cursor-pointer font-medium">{q}</summary><p className="mt-2 text-sm text-muted-foreground">{a}</p></details>)}</div></section>
      <section className="rounded-lg border bg-muted/30 p-5"><h2 className="mb-2 flex items-center gap-2 font-semibold"><LifeBuoy className="h-4 w-4"/>Need help?</h2><p className="mb-4 text-sm text-muted-foreground">Open a GitHub issue with the details.</p><div className="space-y-3"><div><Label htmlFor="support-title">Issue title</Label><Input id="support-title" value={title} onChange={e=>setTitle(e.target.value)} placeholder="Brief summary"/></div><div><Label htmlFor="support-body">Description</Label><Textarea id="support-body" value={body} onChange={e=>setBody(e.target.value)} rows={5} placeholder="Describe the issue..."/></div><Button asChild><a href={href} target="_blank" rel="noopener noreferrer"><ExternalLink className="mr-2 h-4 w-4"/>Open GitHub Issue</a></Button></div></section>
    </div>
  </Shell>;
}

export function WorkflowsPage() {
  const catalog=useCatalog();
  const rows=useMemo(()=>catalog.entries.filter(p=>p.kind==='WORKFLOW').slice(0,24),[catalog]);
  return <Shell title="Workflows" description="Prompt workflows connect multiple prompts into reusable chains. This Holm adapter shows workflow-marked entries when the packaged catalog includes them.">
    <div className="mb-5 flex items-center gap-2 text-sm text-muted-foreground"><Workflow className="h-4 w-4"/>{rows.length} workflows found</div>
    {rows.length?<Cards rows={rows} layout="listing"/>:<div className="rounded-lg border p-8 text-center"><h2 className="font-semibold">No workflows packaged</h2><p className="mt-2 text-sm text-muted-foreground">Deploy with a catalog that includes workflow metadata to populate this page.</p></div>}
  </Shell>;
}

export function DevelopersPage() {
  const [copied,setCopied]=useState(false);
  const url=typeof window==='undefined'?'/_holm/mcp':window.location.origin+'/_holm/mcp';
  async function copy(){await navigator.clipboard.writeText(url);setCopied(true);setTimeout(()=>setCopied(false),1500)}
  return <Shell title="Developer Tools" description="Use prompts.chat from developer workflows through APIs, MCP, and embeddable prompt surfaces.">
    <div className="grid gap-4 md:grid-cols-3">
      <div className="rounded-lg border p-5"><Code2 className="mb-3 h-5 w-5 text-primary"/><h2 className="font-semibold">Holm MCP</h2><p className="mt-2 text-sm text-muted-foreground">Connect tools that support MCP to this app's native endpoint.</p><div className="mt-4"><McpServerPopup/></div></div>
      <div className="rounded-lg border p-5"><Copy className="mb-3 h-5 w-5 text-primary"/><h2 className="font-semibold">Endpoint</h2><p className="mt-2 break-all font-mono text-xs text-muted-foreground">{url}</p><Button className="mt-4" variant="outline" size="sm" onClick={copy}>{copied?<Check className="mr-2 h-3 w-3"/>:<Copy className="mr-2 h-3 w-3"/>}Copy URL</Button></div>
      <div className="rounded-lg border p-5"><ExternalLink className="mb-3 h-5 w-5 text-primary"/><h2 className="font-semibold">Documentation</h2><p className="mt-2 text-sm text-muted-foreground">See local API and self-hosting docs for this Holm package.</p><Button className="mt-4" variant="outline" size="sm" asChild><a href="/docs/api">Open API docs</a></Button></div>
    </div>
  </Shell>;
}

export function BrandPage() {
  return <Shell title="Brand Assets" description="Basic prompts.chat identity assets available in this self-hosted package.">
    <div className="grid gap-4 md:grid-cols-2">
      {[['/logo.svg','Logo'],['/logo-dark.svg','Dark logo'],['/mcp.svg','MCP icon'],['/og.png','Social card']].map(([src,label])=><div key={src} className="rounded-lg border"><div className="flex h-44 items-center justify-center bg-muted/40 p-8"><img src={src} alt={label} className="max-h-28 max-w-full"/></div><div className="flex items-center justify-between p-4"><div><p className="text-sm font-medium">{label}</p><p className="text-xs text-muted-foreground">{src}</p></div><Button variant="outline" size="sm" asChild><a href={src} download><Download className="mr-1 h-3 w-3"/>Download</a></Button></div></div>)}
    </div>
  </Shell>;
}

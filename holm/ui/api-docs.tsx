import React from 'react';
import {BookOpen, CheckCircle2, KeyRound, LockKeyhole, Server, Terminal, XCircle} from 'lucide-react';

const endpoints = [
  {method:'GET', path:'/api/access', auth:'Public', status:'Supported', notes:'Returns the current Holm session approval state and member ID when signed in.'},
  {method:'GET', path:'/api/session', auth:'Public', status:'Supported', notes:'Returns same-origin Holm login, account and POST logout URLs plus the signed-in member summary.'},
  {method:'GET/POST/DELETE', path:'/api/collection', auth:'Signed-in member', status:'Supported', notes:'Per-member saved prompt IDs. Writes require the current Holm member ID and same-origin requests.'},
  {method:'GET/POST/DELETE', path:'/api/me/subscriptions', auth:'Signed-in member', status:'Supported', notes:'Category subscriptions and the local feed. Subscriber counts are public; member choices are private.'},
  {method:'GET', path:'/api/categories/:id/subscribe', auth:'Public', status:'Supported', notes:'Reads category subscriber counts and the current member subscription flag.'},
  {method:'GET/POST/PATCH', path:'/api/me/prompts, /api/prompts, /api/prompts/:id', auth:'Signed-in member for private writes', status:'Supported for TEXT', notes:'Create, edit, publish and withdraw local TEXT prompts. Non-TEXT authoring is intentionally unavailable.'},
  {method:'GET', path:'/api/published, /api/published/:id', auth:'Public or legacy audience', status:'Supported', notes:'Reads visible member publications. New public releases are guest-readable; legacy restricted releases keep their original audience.'},
  {method:'GET/POST/PATCH', path:'/api/prompts/:id/changes', auth:'Signed-in member', status:'Supported for local TEXT publications', notes:'Submit, approve and reject bounded text change requests. Imported catalog prompts are read-only.'},
  {method:'GET/POST/PATCH', path:'/api/bots, /api/bots/:id, /api/bots/teams', auth:'Public reads; signed-in owner writes', status:'Supported for local bots/teams', notes:'Local bot and team authoring. The app stores definitions only; it does not run agents.'},
  {method:'GET', path:'/api/leaderboard', auth:'Public', status:'Snapshot only', notes:'Returns packaged leaderboard snapshots when the community catalog is included; otherwise local rankings are empty.'},
  {method:'GET', path:'/api/media-generate', auth:'Public', status:'Disabled stub', notes:'Returns empty provider lists. This Holm adapter has no AI/media provider integration.'},
];

const unavailable = [
  '/api/mcp hosted prompts.chat endpoint and pchat_ API-key authentication',
  '/api/improve-prompt and AI prompt enhancement',
  '/api/user/api-key and API-key management',
  '/api/upload and remote media generation',
  '/api/admin/* moderation and import endpoints',
  'Votes, comments, examples, notifications and webhook APIs',
  'Skill-file authoring/download APIs and classifier/workflow authoring APIs',
];

function Badge({children, ok}:{children:React.ReactNode; ok?:boolean}) {
  return <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${ok?'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300':'bg-muted text-muted-foreground'}`}>{children}</span>;
}

function Code({children}:{children:React.ReactNode}) {
  return <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs">{children}</code>;
}

export function HolmApiDocs() {
  const base = typeof window === 'undefined' ? 'https://your-holm-host.example' : window.location.origin;
  return <div className="container max-w-5xl py-10">
    <div className="mb-8 space-y-3">
      <Badge ok>Holm adapter API</Badge>
      <h1 className="text-3xl font-bold tracking-tight">API Documentation</h1>
      <p className="max-w-3xl text-muted-foreground">
        This page documents the API surface implemented by this self-hosted Holm package. It is not the hosted prompts.chat API: Holm sign-in, app storage and same-origin browser requests replace API keys and PostgreSQL. MCP tools are exposed through Holm's native endpoint for public discovery and signed-in prompt workflows.
      </p>
    </div>

    <div className="mb-8 grid gap-4 md:grid-cols-3">
      <div className="rounded-lg border p-4">
        <Server className="mb-3 h-5 w-5 text-primary" aria-hidden="true"/>
        <h2 className="font-semibold">Base URL</h2>
        <p className="mt-2 break-all text-sm text-muted-foreground">{base}</p>
      </div>
      <div className="rounded-lg border p-4">
        <KeyRound className="mb-3 h-5 w-5 text-primary" aria-hidden="true"/>
        <h2 className="font-semibold">Authentication</h2>
        <p className="mt-2 text-sm text-muted-foreground">Use Holm browser sessions on this app domain for member web actions. Public MCP discovery tools need no <Code>pchat_</Code> API key; user-owned MCP tools require Holm sign-in and consent.</p>
      </div>
      <div className="rounded-lg border p-4">
        <LockKeyhole className="mb-3 h-5 w-5 text-primary" aria-hidden="true"/>
        <h2 className="font-semibold">Storage boundary</h2>
        <p className="mt-2 text-sm text-muted-foreground">Private drafts, collections and subscriptions live in Holm app/member storage. Stored data is never public unless an endpoint serves it.</p>
      </div>
    </div>

    <section className="mb-10 space-y-4">
      <div className="flex items-center gap-2">
        <CheckCircle2 className="h-5 w-5 text-emerald-600" aria-hidden="true"/>
        <h2 className="text-xl font-semibold">Supported endpoints</h2>
      </div>
      <div className="overflow-x-auto rounded-lg border">
        <table className="w-full min-w-[780px] text-sm">
          <thead className="bg-muted/60 text-left">
            <tr>
              <th className="px-4 py-3 font-medium">Method</th>
              <th className="px-4 py-3 font-medium">Path</th>
              <th className="px-4 py-3 font-medium">Auth</th>
              <th className="px-4 py-3 font-medium">Scope</th>
              <th className="px-4 py-3 font-medium">Notes</th>
            </tr>
          </thead>
          <tbody>
            {endpoints.map((row)=><tr key={row.path} className="border-t align-top">
              <td className="px-4 py-3 font-mono text-xs">{row.method}</td>
              <td className="px-4 py-3"><Code>{row.path}</Code></td>
              <td className="px-4 py-3 text-muted-foreground">{row.auth}</td>
              <td className="px-4 py-3"><Badge ok={row.status.startsWith('Supported')}>{row.status}</Badge></td>
              <td className="px-4 py-3 text-muted-foreground">{row.notes}</td>
            </tr>)}
          </tbody>
        </table>
      </div>
    </section>

    <section className="mb-10 rounded-lg border p-5">
      <div className="mb-3 flex items-center gap-2">
        <Terminal className="h-5 w-5 text-primary" aria-hidden="true"/>
        <h2 className="text-lg font-semibold">Holm MCP endpoint</h2>
      </div>
      <p className="mb-3 text-sm text-muted-foreground">Connect MCP clients to Holm's reserved endpoint on this exact app domain. The adapter exposes public read tools: <Code>search_prompts</Code>, <Code>get_prompt</Code>, <Code>search_bots</Code>, <Code>get_bot</Code>, plus user-owned prompt tools: <Code>my_prompts_list</Code>, <Code>my_prompt_get</Code>, <Code>prompt_create</Code>, <Code>prompt_update</Code>, <Code>prompt_delete</Code>, <Code>prompt_publish</Code> and <Code>prompt_withdraw</Code>.</p>
      <pre className="overflow-x-auto rounded-md bg-muted p-4 text-xs"><code>{`{
  "mcpServers": {
    "prompt-library": {
      "url": "${base}/_holm/mcp"
    }
  }
}`}</code></pre>
    </section>

    <section className="mb-10 grid gap-6 md:grid-cols-[1fr_1fr]">
      <div className="rounded-lg border p-5">
        <div className="mb-3 flex items-center gap-2">
          <Terminal className="h-5 w-5 text-primary" aria-hidden="true"/>
          <h2 className="text-lg font-semibold">Example: session</h2>
        </div>
        <pre className="overflow-x-auto rounded-md bg-muted p-4 text-xs"><code>{`curl ${base}/api/session`}</code></pre>
        <p className="mt-3 text-sm text-muted-foreground">From browser code, use same-origin <Code>fetch('/api/session')</Code>. The response includes Holm account URLs only when the node provides them.</p>
      </div>
      <div className="rounded-lg border p-5">
        <div className="mb-3 flex items-center gap-2">
          <BookOpen className="h-5 w-5 text-primary" aria-hidden="true"/>
          <h2 className="text-lg font-semibold">Example: read public releases</h2>
        </div>
        <pre className="overflow-x-auto rounded-md bg-muted p-4 text-xs"><code>{`curl ${base}/api/published?limit=20`}</code></pre>
        <p className="mt-3 text-sm text-muted-foreground">Visibility is enforced by the app. New public releases can be read by guests; older restricted releases remain limited to their original audience.</p>
      </div>
    </section>

    <section className="space-y-4">
      <div className="flex items-center gap-2">
        <XCircle className="h-5 w-5 text-destructive" aria-hidden="true"/>
        <h2 className="text-xl font-semibold">Unavailable hosted-service APIs</h2>
      </div>
      <p className="text-muted-foreground">These hosted prompts.chat APIs are intentionally not exposed by the Holm package. Use the upstream hosted service or the Next/Postgres self-host distribution if you need them.</p>
      <ul className="grid gap-2 md:grid-cols-2">
        {unavailable.map(item=><li key={item} className="rounded-md border p-3 text-sm text-muted-foreground">{item}</li>)}
      </ul>
    </section>
  </div>;
}

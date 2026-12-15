import React from 'react';
import {BellOff, KeyRound, Palette, ShieldCheck, UserRound} from 'lucide-react';
import {identity} from './identity';

function Row({icon:Icon,title,children,action}:{icon:React.ComponentType<{className?:string}>;title:string;children:React.ReactNode;action?:React.ReactNode}) {
  return <section className="rounded-lg border p-5 sm:flex sm:items-start sm:justify-between sm:gap-6">
    <div className="flex gap-3">
      <Icon className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden="true"/>
      <div>
        <h2 className="font-semibold">{title}</h2>
        <div className="mt-1 text-sm leading-6 text-muted-foreground">{children}</div>
      </div>
    </div>
    {action&&<div className="mt-4 shrink-0 sm:mt-0">{action}</div>}
  </section>;
}

function ButtonLink({href,children}:{href:string;children:React.ReactNode}) {
  return <a href={href} className="inline-flex h-9 items-center rounded-md border px-3 text-sm font-medium hover:bg-muted">{children}</a>;
}

export function HolmSettingsPage() {
  const account = identity?.account;
  const login = identity?.login;
  const member = identity?.member;
  return <div className="container max-w-3xl py-10">
    <div className="mb-8 space-y-3">
      <h1 className="text-3xl font-bold tracking-tight">Settings</h1>
      <p className="text-muted-foreground">This Holm package uses Holm account management and local app storage instead of the hosted prompts.chat settings database.</p>
    </div>
    <div className="grid gap-4">
      <Row icon={UserRound} title="Account">
        {member?<p>Signed in as <strong className="text-foreground">{member.name || 'Member'}</strong>. Profile identity is managed by this Holm node.</p>:<p>You are browsing as a guest. Sign in with the Holm account service to create private prompts, collections, bots and teams.</p>}
      </Row>
      <Row icon={ShieldCheck} title="Local member data" action={<ButtonLink href="/me/prompts">Open my prompts</ButtonLink>}>
        <p>Private drafts, version history, collection saves and subscriptions are scoped to your Holm member on this app. They are not synced to the hosted prompts.chat service.</p>
      </Row>
      <Row icon={KeyRound} title="API keys and MCP">
        <p>The hosted <code className="rounded bg-muted px-1 py-0.5 text-xs">pchat_</code> API-key flow is not available here. Use same-origin browser actions documented on <a className="underline" href="/docs/api">the Holm API page</a>. MCP tools for public search and your own prompt create/edit/delete/publish workflows are available at <code className="rounded bg-muted px-1 py-0.5 text-xs">/_holm/mcp</code>.</p>
      </Row>
      <Row icon={Palette} title="Appearance">
        <p>Theme preference is stored in this browser through the bundled upstream theme control. Organization branding is fixed at build/deploy time for this Holm package.</p>
      </Row>
      <Row icon={BellOff} title="Notifications">
        <p>Email, web push and hosted prompts.chat notification settings are not part of this adapter. Ask your operator which Holm node-level notifications or backups apply to this installation.</p>
      </Row>
    </div>
    <div className="mt-8 flex flex-wrap gap-3">
      {account?<ButtonLink href={account}>Open Holm account</ButtonLink>:login?<ButtonLink href={login}>Sign in</ButtonLink>:null}
      <ButtonLink href="/privacy">Privacy notice</ButtonLink>
      <ButtonLink href="/terms">Terms notice</ButtonLink>
    </div>
  </div>;
}

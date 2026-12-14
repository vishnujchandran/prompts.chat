import React from 'react';
import {AlertTriangle, Database, FileText, Scale, ShieldCheck, UserRound} from 'lucide-react';

function Card({icon:Icon,title,children}:{icon:React.ComponentType<{className?:string}>;title:string;children:React.ReactNode}) {
  return <section className="rounded-lg border p-5">
    <div className="mb-3 flex items-center gap-2">
      <Icon className="h-5 w-5 text-primary" aria-hidden="true"/>
      <h2 className="text-lg font-semibold">{title}</h2>
    </div>
    <div className="space-y-3 text-sm leading-6 text-muted-foreground">{children}</div>
  </section>;
}

function Shell({eyebrow,title,children}:{eyebrow:string;title:string;children:React.ReactNode}) {
  return <div className="container max-w-4xl py-10">
    <div className="mb-8 space-y-3">
      <span className="inline-flex rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">{eyebrow}</span>
      <h1 className="text-3xl font-bold tracking-tight">{title}</h1>
      <p className="text-muted-foreground">This page describes the self-hosted Holm adapter. Your node operator may need to publish additional organization-specific legal terms, contact details and retention policies.</p>
    </div>
    <div className="grid gap-5">{children}</div>
  </div>;
}

export function HolmPrivacyPage() {
  return <Shell eyebrow="Holm adapter notice" title="Privacy">
    <Card icon={Database} title="Where data lives">
      <p>This app stores its runtime data in the Holm node selected by the operator. The active Holm SQLite cartridge is the durable instance. The adapter does not contact the hosted prompts.chat production database for member drafts, collections, subscriptions, local bots, teams or change requests.</p>
      <p>Optional packaged catalog files are static release assets. They may include public prompt and directory metadata from the pinned upstream export when the operator builds with the community catalog.</p>
    </Card>
    <Card icon={UserRound} title="Account identity">
      <p>Holm supplies sign-in, account and session handling on this app domain. The app sees the signed-in Holm member ID, display name and picture URL when Holm provides them. Private app data is keyed to the current Holm member storage realm, not to browser-provided identifiers.</p>
      <p>There is no prompts.chat API-key system in this adapter. Do not paste secrets, provider keys or private credentials into prompts, bot instructions or public publications unless your organization explicitly permits that.</p>
    </Card>
    <Card icon={ShieldCheck} title="Visibility boundaries">
      <p>Guests can read public library pages and new explicitly public releases. Personal collections, private drafts and private bot instructions require the owning Holm session. Publishing a prompt makes the current released text readable according to the adapter’s visibility rules; withdrawing it stops fresh reads but cannot recall copies already viewed or downloaded.</p>
      <p>Legacy restricted publications from earlier adapter versions keep their original audience instead of silently becoming guest-readable.</p>
    </Card>
    <Card icon={AlertTriangle} title="Operator responsibility">
      <p>The operator controls the Holm node, backups, access grants, retention, network exposure and any production monitoring. Ask your operator for the policy that applies to your installation. This page is an implementation notice, not legal advice.</p>
    </Card>
  </Shell>;
}

export function HolmTermsPage() {
  return <Shell eyebrow="Holm adapter notice" title="Terms">
    <Card icon={Scale} title="Installation-specific terms">
      <p>This self-hosted package is an independent adapter of prompts.chat for Holm. It does not make your installation part of the hosted prompts.chat service. Your use of this instance is governed by the organization or person operating the Holm node.</p>
      <p>If the operator has not supplied additional terms, treat this instance as a private/team tool: use it lawfully, respect other members’ content, and do not attempt to bypass Holm access controls or storage boundaries.</p>
    </Card>
    <Card icon={FileText} title="Licenses and imported content">
      <p>The upstream prompts.chat code and site-authored content are MIT-licensed, and the prompt dataset is CC0. The package includes license files and notices. Optional community catalog entries are public prompt data, not accounts on this Holm node.</p>
      <p>Content that members create on this installation remains subject to the operator’s policy and any license the author chooses. Publishing locally does not automatically submit content to the hosted prompts.chat service.</p>
    </Card>
    <Card icon={ShieldCheck} title="Unsupported service features">
      <p>This adapter intentionally omits hosted-service features such as votes, comments, API keys, hosted MCP tools, moderation dashboards, AI enhancement providers and media generation. Interfaces that mention those features elsewhere should be treated as unavailable unless this adapter page or the parity ledger says they are implemented.</p>
    </Card>
    <Card icon={AlertTriangle} title="No warranty from the adapter">
      <p>The Holm adapter is provided as software for self-hosting. The operator is responsible for validating the package, configuring Holm safely, backing up the cartridge and deciding whether it is suitable for their team.</p>
    </Card>
  </Shell>;
}

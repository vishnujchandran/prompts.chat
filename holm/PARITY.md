# Self-host parity ledger

Baseline access difference: Holm requires operator-approved organization membership even for browsing. Baseline: `f/prompts.chat` at `dec8ab52576c3a6fec3b875e4b0ebd0305b96807`, clone branding, credentials registration, AI providers disabled. One row per upstream `src/app/**/page.tsx` pattern. **Tested** means the named journey on the disposable Holm node, not all controls, roles or visual states. **Partial** means useful interactions work but important contracts differ. **Open** is not a working port. HTTP 200 for the generic SPA shell is not page coverage. The 58 pages do not include the separate HTTP API/export routes.

| Page | State | Working scope / remaining acceptance gate |
|---|---|---|
| `/` | Partial | Self-host hero, account, browse/feed and navigation. Homepage discovery uses snapshot data, not every upstream live section. |
| `/login` | Adapted | Same-origin redirect to hosted Holm login; development identity and guest return links tested, human OAuth not verified. |
| `/register` | Adapted | Same hosted identity flow, not a second credentials database. Provider enrollment not verified. |
| `/collection` | Tested | Save/remove catalog prompts, cold reload, member isolation, sign-out. |
| `/feed` | Tested | Empty state, browse categories, subscriptions, latest 30 matching public catalog prompts, reload and unsubscribe. Published categorized TEXT is merged into this catalog. |
| `/categories` | Partial | Upstream index markup, real counts and member subscription toggles. Snapshot lacks hierarchy/description metadata. |
| `/categories/[slug]` | Partial | Stable URLs, subscription, subscriber count, body/title search, sort and pagination. No MCP configuration or bot category totals. |
| `/tags` | Tested | Original tag index with colors, counts and links to local details. |
| `/tags/[slug]` | Partial | Original tag heading/cards and reloadable pagination over public dataset. Owner-private tag matches and bot taxonomy not joined. |
| `/discover` | Partial | Featured/latest public snapshot. Live discovery signals not implemented. |
| `/prompts` | Partial | Seeded catalog plus current member publications, local search, filters and sort. No semantic search. |
| `/prompts/new` | Partial | Upstream TEXT form, private save/edit, explicit public release and withdrawal. Structured/media and collaborative authoring missing. |
| `/prompts/[id]` | Partial | Catalog and published TEXT details, private author history, approved colleague search/direct URL after sharing, outsiders denied and denial after withdrawal. Live votes/comments, connection graphs and comparisons missing. |
| `/prompts/[id]/edit` | Partial | Owner TEXT edit and publish/withdraw; previous private versions never exposed. Unauthorized/stale overwrite denied. Other formats open. |
| `/prompts/[id]/changes/new` | Open | Submit a change proposal to an eligible prompt. |
| `/prompts/[id]/changes/[changeId]` | Open | Review, permissions, accept/reject, version creation. |
| `/[username]` | Partial | `@username` catalog attribution and separate member-only prompt list; not a full editable profile. |
| `/skills` | Partial | Snapshot skill list, search and detail. Skill file viewer, authoring and downloads open. |
| `/taste` | Partial | Browse snapshot taste entries; full upstream format/editor open. |
| `/bots` | Partial | Browse/search real summaries; missing full platform/category filtering. |
| `/bots/[slug]` | Partial | Local summary. Missing instructions, bundles, installation, pairings and version history. |
| `/bots/new` | Open | Create and validate bot configuration; must not be treated as a display slug. |
| `/bots/[slug]/edit` | Open | Owner edit/persistence/authorization. |
| `/bots/[slug]/changes/new` | Open | Propose changes to a bot. |
| `/bots/[slug]/changes/[changeId]` | Open | Review changes and reconcile versions. |
| `/bots/teams` | Partial | Search public teams and follow members. Missing upstream graph and install flow. |
| `/bots/teams/[slug]` | Partial | Local team and member links; no handoff graph/install. |
| `/bots/teams/new` | Open | Create team, roles and handoffs. |
| `/bots/teams/[slug]/edit` | Open | Authorized team editing and consistent membership. |
| `/bots/teams/[slug]/changes/new` | Open | Propose team changes. |
| `/bots/teams/[slug]/changes/[changeId]` | Open | Review and apply changes. |
| `/classifiers` | Open | Search/filter definitions and chains, disclaimer, actual local records. |
| `/classifiers/new` | Open | Validate/save classifier definitions. |
| `/classifiers/[slug]` | Open | Definition, copyable request, scenario exploration, metadata. |
| `/classifiers/[slug]/edit` | Open | Owner edit and version tracking. |
| `/classifiers/[slug]/changes/new` | Open | Submit proposed definition changes. |
| `/classifiers/[slug]/changes/[changeId]` | Open | Review metadata and accept/reject. |
| `/classifiers/chains/[slug]` | Open | Chain visualization, scenario selection and step navigation. |
| `/workflows` | Open | Root prompts and real flow connections. A plain list of prompts is not a workflow port. |
| `/promptmasters` | Partial | Period picker and sorting of attributed snapshot totals, not live votes from this node. |
| `/settings` | Open | Profile/preferences; API keys and revocation if enabled. Holm Account does not replace in-app settings. |
| `/admin` | Open | Moderation/admin operations with independent server-side roles. Do not infer rights from UI. |
| `/how-to-write-effective-prompts` | Tested | Original guide, expandable sections, local clipboard and language selector. External book purchase remains outbound. |
| `/docs/self-hosting` | Adapted | Original documentation of the Next/Postgres distribution. For this adapter's commands use `holm/README.md`. |
| `/docs/api` | Open | Must accurately distinguish implemented local endpoints from unavailable ones. |
| `/presentation` | Tested | Original slide deck, buttons and keyboard navigation. |
| `/embed` | Open | Query-configured preview, safe embed policy and working interactive controls. |
| `/developers` | Open | Local tokenizer, builder and embed designer; editor assets/CSP need review. Enhancer is provider-dependent. |
| `/book` | Open | Chapter navigation and continue-reading state. |
| `/book/[slug]` | Open | Localized MDX, interactive blocks and reading progress. |
| `/kids` | Open | Not in the clone header; direct route is a separate learning app. |
| `/kids/map` | Open | Local learning progress, settings and unlocked levels. |
| `/kids/level/[slug]` | Open | Play lessons, validate answers, persist progress and return to map. |
| `/privacy` | Open | Verify legal/data-handling claims against actual Holm behavior before serving. |
| `/terms` | Open | Review operator-specific terms, not a silent copy of hosted service obligations. |
| `/about` | Config-dependent | Pinned source checks static clone config; wizard vs runtime override can differ. Not ported. |
| `/brand` | Config-dependent | Clone mode hides brand assets; Holm currently shows generic unavailable, not a native 404. |
| `/support` | Adapted | Clone-mode redirect to `/`; no form sending mail or opening upstream issues. |

Regression commands: `python3 holm/tests/catalog_test.py`, `python3 holm/tests/page_inventory.py`, and the guest/member browser journeys in `holm/tests/` (see README). Private, bot and classifier data must not be exposed just to fill a page. The shipping gate remains closed while core flows are open.

# Self-host parity ledger

**Visual acceptance rule:** `/` is the only custom app page. For every other route, the reference is the pinned, running self-host build with matching seed data, account role, configuration, viewport and theme—not the hosted marketing site. Reuse upstream page markup, components, copy, navigation and interactions. Holm supplies identity and storage; its hosted sign-in/account screens are platform surfaces. No snapshot-only directory, unavailable page, or visually similar stand-in counts as parity. Compare loading, empty, populated and error states where applicable. Track visual evidence separately from functional tests.

Guests can browse this installation’s public library. The default build starts without imported prompts; the upstream community catalog is opt-in. Holm identity replaces upstream login for member workflows. The v0.1.0 roster still scopes older restricted publications only. Baseline: `f/prompts.chat` at `dec8ab52576c3a6fec3b875e4b0ebd0305b96807`, clone branding, credentials registration, AI providers disabled. One row per upstream `src/app/**/page.tsx` pattern. **Tested** means the named journey on the disposable Holm node, not all controls, roles or visual states. **Partial** means useful interactions work but important contracts differ. **Open** is not a working port. HTTP 200 for the generic SPA shell is not page coverage. The 58 pages do not include the separate HTTP API/export routes.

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
| `/prompts` | Partial | Optional seeded catalog plus visible member publications, local search, filters and sort; unseeded empty state. No semantic search. |
| `/prompts/new` | Partial | Upstream TEXT form, private save/edit, explicit public release and withdrawal. Structured/media and collaborative authoring missing. |
| `/prompts/[id]` | Partial | Bundled and member-published TEXT details. New explicitly public releases are guest-readable; v0.1.0 restricted releases keep their original audience. Owner history is private; withdrawal removes the shared body. Live votes/comments, connection graphs and comparisons missing. |
| `/prompts/[id]/edit` | Partial | Owner TEXT edit and publish/withdraw; previous private versions never exposed. Unauthorized/stale overwrite denied. Other formats open. |
| `/prompts/[id]/changes/new` | Partial | Upstream TEXT form and diff preview on a disposable Holm node: a second signed-in member proposed an edit to a locally published TEXT prompt. Guests and the owner cannot submit through the API; imported entries are read-only. Not deployed to production. |
| `/prompts/[id]/changes/[changeId]` | Partial | Real Holm storage with two dev-login members and a guest: owner approved with a note and rejected a separate request; retried approval added no duplicate version. A newer owner edit blocked stale approval. After withdrawal, list and detail reads returned 404 for all three sessions. Reopen, author dismissal and production-provider checks remain open. |
| `/[username]` | Partial | `@username` catalog attribution and separate member-only prompt list; not a full editable profile. |
| `/skills` | Partial | Upstream Agent Skills header, description, empty state and infinite list; optional catalog skill bodies, URL search/sort and progressive paging. Create Skill is disabled: authoring, multi-file viewer and downloads remain open. |
| `/taste` | Partial | Browse snapshot taste entries; full upstream format/editor open. |
| `/bots` | Partial | Upstream directory JSX, BotFilters, cards, and 24-per-page navigation. Public-only listing; search matches title/description, not full bot instructions. Platform/category/tag filters use available summary metadata. Live votes and MCP are not implemented. |
| `/bots/[slug]` | Partial | Local summary. Missing instructions, bundles, installation, pairings and version history. |
| `/bots/new` | Partial | Upstream form tested on a disposable Holm node with two distinct dev-login members. Public and private bot creation/reload passed; private bot absent from guest and other-member reads and searches. |
| `/bots/[slug]/edit` | Partial | Local candidate: owner edits persist and stale/foreign writes are refused on the disposable Holm node; visibility changes, history and admin operations not ported. |
| `/bots/[slug]/changes/new` | Open | Propose changes to a bot. |
| `/bots/[slug]/changes/[changeId]` | Open | Review changes and reconcile versions. |
| `/bots/teams` | Partial | Local unseeded empty directory now renders the upstream page JSX and TeamFilters. Guest measurements at 390/1280: heading origin and empty-message bounds match; heading 2px narrower. The older comparison lacked the reference HF Data Studio row. The local candidate now includes the upstream public dataset toolbar; MCP is still unavailable. Local populated directory now uses upstream JSX and the D3 graph; keyboard team selection, member dialog, and navigation tested with public local records in the fixture. Optional seeded teams have no inferred handoffs. Not in production gen 12. |
| `/bots/teams/[slug]` | Partial | Upstream detail layout, interactive single-team graph, member cards and handoff links use local records. On matching populated guest fixtures the graph was the same size, 20px higher on phone and 12px higher on desktop. Vote/install controls are omitted, not mocked; admin, review and version panels remain open. |
| `/bots/teams/new` | Partial | Local upstream form and schemas; real-node browser journey selects two public local bots, creates roles/handoff, saves and reopens. No private/seeded member selection yet. |
| `/bots/teams/[slug]/edit` | Partial | Disposable Holm node: owner edits a handoff; guest and other-member writes, stale revisions, cross-origin changes and invalid links are denied. A fresh guest read after node restart retained both members and the edited handoff. Not a production OAuth test. |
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
| `/promptmasters` | Partial | Period picker and sorting. Empty by default; seeded mode shows attributed snapshot totals. No live votes or rankings from this node. |
| `/settings` | Adapted | Holm-specific settings surface explains Holm account management, local member data, absence of hosted API keys/notifications, and the native `/_holm/mcp` endpoint for public discovery plus signed-in prompt workflows. Build/validation checked; not a full upstream settings port. |
| `/admin` | Open | Moderation/admin operations with independent server-side roles. Do not infer rights from UI. |
| `/how-to-write-effective-prompts` | Tested | Original guide, expandable sections, local clipboard and language selector. External book purchase remains outbound. |
| `/docs/self-hosting` | Adapted | Original documentation of the Next/Postgres distribution. For this adapter's commands use `holm/README.md`. |
| `/docs/api` | Adapted | Holm-specific API page documents implemented same-origin endpoints, Holm-session auth, storage boundaries, native `/_holm/mcp` tools and explicitly unavailable hosted `/api/mcp`/API-key/provider/admin surfaces. Build/validation checked; live browser visual pass still pending. |
| `/presentation` | Tested | Original slide deck, buttons and keyboard navigation. |
| `/embed` | Open | Query-configured preview, safe embed policy and working interactive controls. |
| `/developers` | Open | Local tokenizer, builder and embed designer; editor assets/CSP need review. Enhancer is provider-dependent. |
| `/book` | Open | Chapter navigation and continue-reading state. |
| `/book/[slug]` | Open | Localized MDX, interactive blocks and reading progress. |
| `/kids` | Open | Not in the clone header; direct route is a separate learning app. |
| `/kids/map` | Open | Local learning progress, settings and unlocked levels. |
| `/kids/level/[slug]` | Open | Play lessons, validate answers, persist progress and return to map. |
| `/privacy` | Adapted | Holm-specific implementation notice covers node-local storage, Holm identity, visibility boundaries and operator responsibility without copying hosted-service claims. Build/validation checked; operator legal review still required. |
| `/terms` | Adapted | Holm-specific installation terms page distinguishes this self-hosted adapter from the hosted service, summarizes license/content boundaries and unsupported service features. Build/validation checked; operator legal review still required. |
| `/about` | Config-dependent | Pinned source checks static clone config; wizard vs runtime override can differ. Not ported. |
| `/brand` | Config-dependent | Clone mode hides brand assets; Holm currently shows generic unavailable, not a native 404. |
| `/support` | Adapted | Clone-mode redirect to `/`; no form sending mail or opening upstream issues. |

### Populated Teams visual checkpoint (local)

`holm/tests/team_reference.py` compares an existing publicly visible test team on the pinned self-host with the same bot names, roles and handoff in the built Holm fixture. At 390 and 1280px the Teams directory graph and filter sidebar matched upstream bounding boxes. This is not a whole-page pixel match. After reusing upstream's Bots and Skills listings, heading origins and heights matched at both widths (widths differ by 1px). The Bots sidebar started at y=301/157 on phone/desktop on both builds; on desktop it was 6px shorter on Holm. Restoring the real HF dataset toolbar corrected the 40px mobile prompt-list offset: the filter row starts at y=205 on both. The popover uses an offline textarea for SQL; MCP, AI SQL generation and hosted widgets remain absent. The graph journey also tests opening a member via keyboard, its role, navigation to its bot page, selecting a team, editing a handoff and reloading. Live-provider identity is not covered by the fixture.

Regression commands: `python3 holm/tests/catalog_test.py`, `python3 holm/tests/page_inventory.py`, and the guest/member browser journeys in `holm/tests/` (see README). Private, bot and classifier data must not be exposed just to fill a page. The shipping gate remains closed while core flows are open.

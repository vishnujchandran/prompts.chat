# prompts.chat on Holm — self-host adapter (in progress)

Self-host [prompts.chat](https://github.com/f/prompts.chat) on your Holm node. Start with your team's own prompts, fill in variables, and copy prompts into the AI tool of your choice. Use Holm sign-in to keep a personal collection, write drafts, and share prompts on your installation.

## Build and preview

From the repository root, use Python 3, Node.js 22+ with npm, and the Holm CLI:

```sh
npm ci --prefix holm
python3 holm/build.py
holm app validate holm/dist/package --spec-v1
```

The default package includes **no community prompts**. Members start drafts privately and can publish to the library for anyone to read. To include the pinned upstream catalog and read-only directories instead, build with `python3 holm/build.py --include-community-catalog`. Switching packages on the same app ID does not clear member storage. Bookmarks for omitted upstream entries remain stored and resolve again after restoring the seeded package. The Teams directory lists bot teams, not Holm members. It remains visible and empty on an unseeded install. The bot and bot-team editors reuse the upstream forms; see the authoring scope below.

Deploy `holm/dist/package/` to an authorized test host with `--spec-v1`. No roster is needed on a new install. Guests can browse, search and copy. Holm sign-in unlocks personal features. On upgrade, retain `ORG_MEMBER_IDS` solely for the original audience of v0.1.0 publications; those prompts do not become public through an upgrade or edit. `preview.py` serves a locked notice only, not an alternate way to view the library. No separate Next.js or PostgreSQL service runs on Holm.

## What is upstream, and what is adapted?

The build reads upstream source at `dec8ab52576c3a6fec3b875e4b0ebd0305b96807`. The homepage component, header, footer, prompt cards, filter sidebar, category pills, interactive prompt content, variable modal, theme styles and translations are imported from that repository. Dependencies are installed only under `holm/`. The adapter bundles them locally; it does not rewrite upstream files or embed the hosted site.

[`ui/`](ui/) supplies browser routing, guest state, catalog queries and the list/detail page composition. [`bundle.mjs`](bundle.mjs) defines the framework integration points and packages local fonts, CSS and notices. The upstream self-host branding branch renders “Prompt Library.” Repository promotions, the mobile course video, and browser extension advertising are not packaged. Original project credits remain in the footer and notices. Internal navigation stays on the instance. With the optional catalog, Teams and Bots offer searchable public summaries and member links, not installable bundles or editable bots. Skills and Taste browse exact matches in the packaged prompt catalog; Tags and Categories have their original index/detail views over the packaged catalog. Promptmasters shows the upstream public leaderboard snapshot with period and sort controls, not votes cast on this instance. Contributor links show matching catalog prompts, not member accounts. Unported paths show a local unavailable page. Run/share actions that the visitor chooses may open external sites. The header uses Holm's same-origin account service for sign-in, account management and POST sign-out. Bookmarks for catalog prompts persist in per-member DS; `/collection` supports loading more and removal from a prompt's detail page. The Python preview does not serve member content. On Holm, no upstream account, password or production DB is used. The upstream TEXT form starts private. Choose **Create → Prompt**, or reopen your document from **Profile**. To publish its current text and display name on this installation, turn off **Private** and save. For a new publication, anyone who can reach the installation can read the shared text; the owner’s edit URL and version history stay private. To withdraw, edit the published prompt, turn **Private** back on, and save. The public index and body are removed, including from fresh search and collection views. Withdrawal cannot recall copies already read or downloaded.

`api/private-prompts.js` keeps authoritative documents and history in member DS. `api/publication.js` updates public summaries and bodies atomically in shared DS, with a revision record preventing out-of-order delivery from restoring withdrawn text. Withdrawal revokes access before the private edit is committed. On an interrupted write the owner should reopen the prompt and review its actual visibility before retrying. Only an explicit public write can republish. The public index is limited to 500 active member publications, read in pages of 50 summaries. TEXT requests are bounded to 64 KiB, content to 32,768 characters, and owner history to five snapshots per page. Stale edits receive 409. Non-text authoring, collaborator lookup, version comparison/restore, voting, comments, AI search and translation are not implemented in this checkpoint. A matching component is not evidence of a working member feature.

See [the page-by-page parity ledger](PARITY.md) for working journeys, differences and open routes. On Holm, category subscriptions persist across sessions. The feed shows the latest 30 matching public catalog entries. The app's shared DS holds an indexed membership relation so it can atomically derive subscriber counts; only counts are public, and each member can read/change only their own subscriptions. The original category/tag page markup and guide are bundled locally. The pinned export does not contain a full category hierarchy or bot-category counts.

## Release scope

This build is a **self-hosted prompt library**, not the complete prompts.chat service. It supports browsing and copying the bundled catalog, variable substitution, collections, category subscriptions, creating, editing, sharing and withdrawing TEXT prompts, and Holm-native MCP tools for public search plus signed-in prompt workflows. Guests can read the bundled catalog and explicitly public releases. Collections, personal drafts and version history require the owning Holm session.

Not included: live votes, comments and rankings; change review for imported entries, bots and teams; full author profiles, settings and moderation; non-TEXT authoring; bot/team installation and skill-file editing; classifiers, chains and workflow graphs; developer/API tools and embeds; interactive book and kids lessons; operator-specific terms/privacy pages; and AI/provider integrations. Some directories and rankings are read-only snapshots. See [PARITY.md](PARITY.md) for individual routes and partial behaviors. The upstream Next.js deployment remains available for workflows outside this scope.

The build uses the upstream logo as the Holm symbol and generates the install icons locally. The verified v0.1.0 installer predates guest browsing. For a release, validate the **built package**, put that package at `holm/` in the tagged release tree, and test installing the remote tag on an unused host. Use a new version tag rather than moving v0.1.0. Do not package a real roster, login session, or operator credentials.

## TEXT change requests (local candidate)

On a locally authored, web-public TEXT prompt, a signed-in non-owner can choose **Propose Changes**, edit the title or text, preview the diff and submit a reason. The proposal is public to readers of that prompt; it does not change the prompt until the owner approves. The owner can reject without changing the prompt, or approve once to create a new private-history version and publish the accepted text. An edit to the base revision blocks stale approval. Withdrawal removes the associated public proposals and diffs, including at their old URLs after re-sharing. Previously downloaded copies cannot be recalled. Private prompts, legacy restricted shares and the optional imported catalog are ineligible.

Change requests are bounded to 16 per active publication and three pending per proposer per prompt. This first implementation does not support reopening, dismissing, notifications, contributor-profile updates or admin overrides. A private decision receipt allows retries after an interrupted publication update; it is not a public history feed. The upstream diff uses a bounded whole-text fallback for large edits. Run `node --test holm/tests/publication-order.mjs` and `python3 holm/tests/text_review.py` (built app with fixture identities/storage); for real-node testing pass a disposable loopback dev origin and its exact app ID to the latter.

## Local bot and bot-team authoring

On **Bots → New bot**, choose a platform and save instructions. A bot can be public or private; in this milestone visibility is fixed after creation. Public bots appear in search; private bots and their instructions stay in the owner's Holm member store. On **Teams → Create team**, select two to twelve public local bots, give them roles, and add directed, labeled handoffs. Save and reopen the team, or use **Edit team** as the owner. Viewing a public team needs no account. A team describes its members’ handoffs; the Holm app does not run agents or execute instructions.

The directory and detail page render upstream’s interactive team graph, keyboard-operable member nodes, roles and directed handoffs. The graph code is loaded only on team pages. This is a local implementation checkpoint, not full upstream parity: private members in public teams, exports/installs, moderation, versions and change proposals are not supported yet. Seeded directory entries are read-only and cannot be selected as locally owned records. The write boundary requires a same-origin member session, an expected owner identity and revision, and idempotent create keys. Maximum 64 public bots, 64 teams, and 64 private bots per member; writes are bounded to 48 KiB and 30/minute per member and storage realm. To replay the two-account journey after building, use `python3 holm/tests/bot_team_journey.py` (auth/storage fixtures), or pass a disposable loopback Holm dev-login origin and its app ID for a real-node run.

## Data and credits

Optional upstream prompt bodies come from the pinned `prompts.csv` (3,259 records), **not** from a production database. [`metadata.json`](metadata.json) is a pinned, allowlisted subset of the public catalog export: 3,216 matching prompts have extra metadata such as a public ID, category, tags, contributor usernames, date, or vote count. Counts and ordering therefore differ from the live service. Bodies and card copy text are loaded from local JSON chunks. Searches cover titles, contributors, descriptions, excerpts, categories and tags; there is no semantic search or runtime sync.

For an intentional metadata refresh, download a public `prompts.json?full_content=true` export separately, then run `python3 holm/import_metadata.py /path/to/export.json`. Review the resulting diff before building. Never use an authenticated export or include account credentials. Files produced by `build.py` are ignored and regenerated.

`directories/` contains pinned public directory summaries normalized by `import_directories.py` (589 bots, 70 teams), three leaderboard periods without avatars, and skill/taste classifications for exact matches. No runtime directory lookup contacts the upstream service. `api/main.js` serves the leaderboard period requested by the original component from packaged JSON.

Created upstream by Fatih Kadir Akın and contributors. Upstream's [license split](../LICENSE) is [MIT](../LICENSE-MIT) for code/site-authored content and [CC0](../LICENSE-CC0) for prompt data. Bundled notices are under `web/notices/` in the package. This is an independent adapter, not the upstream hosted service.

## Directory behavior

Bots uses the upstream filter sidebar with public summary search, platform, category, tag and sort filters, and 24-item pagination. Agent Skills uses the upstream infinite list over optional seeded skills; local skill authoring is not yet supported. The HF Data Studio toolbar opens the **public upstream Hugging Face dataset**, not your Holm library. No network request to Hugging Face is needed to display the toolbar or edit SQL. Only clicking Open/Run opens an external URL; SQL you type in that query is included in the URL. The editor is a local textarea, not a CDN-hosted Monaco instance. AI-generated SQL is not enabled.

## Verification

Use the [release test checklist](TEST-CHECKLIST.md) to record results for a specific build, node and tag.

See [the performance audit](PERFORMANCE.md) for reproducible guest navigation measurements, the startup bundle budget and the boundaries on caching public assets.

```sh
python3 holm/tests/page_inventory.py
python3 holm/tests/catalog_test.py
# Browser tests: disposable loopback Holm node, empty roster, dev login enabled, run serially.
export PROMPTS_TEST_HOME=/tmp/<disposable-node-home>
python3 holm/tests/organization.py http://prompt-library.holm.localhost:4868 <local-app-id>
python3 holm/tests/browser.py http://prompt-library.holm.localhost:4868 <local-app-id>
# Disposable loopback node with development login explicitly enabled; creates synthetic members:
python3 holm/tests/member_collection.py http://prompt-library.holm.localhost:4868 <local-app-id>
python3 holm/tests/private_prompts.py http://prompt-library.holm.localhost:4868 <local-app-id>
node --test holm/tests/publication-order.mjs
python3 holm/tests/publication.py http://prompt-library.holm.localhost:4868 <local-app-id>
python3 holm/tests/feed.py http://prompt-library.holm.localhost:4868 <local-app-id>
```

The default catalog test verifies that the package contains no imported entries or body chunks. For the optional seeded build, use `python3 holm/tests/catalog_test.py --include-community-catalog` to compare each body with its exact CSV field. The following catalog browser journeys use that seeded fixture. Browser tests exercise the homepage, filtering, desktop/mobile layouts, direct links, exact clipboard contents, variable substitution and reset, and backwards-compatible links. They reject page errors and unexpected external requests during that journey. Set `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` for an installed Chromium and `PROMPTS_QA` to save screenshots.

# prompts.chat on Holm — self-host adapter (in progress)

Self-host [prompts.chat](https://github.com/f/prompts.chat) on your Holm node. Browse the bundled catalog, fill in variables, and copy prompts into the AI tool of your choice. Use Holm sign-in to keep a personal collection, write drafts, and share prompts on your installation.

## Build and preview

From the repository root, use Python 3, Node.js 22+ with npm, and the Holm CLI:

```sh
npm ci --prefix holm
python3 holm/build.py
holm app validate holm/dist/package --spec-v1
```

Deploy `holm/dist/package/` to an authorized test host with `--spec-v1`. Set `ORG_MEMBER_IDS` to a JSON array of Holm member IDs to grant access on this build. Example: `holm @<peer> app env set <app-id> ORG_MEMBER_IDS '["<verified-member-id>"]'`. Removing an ID revokes subsequent requests; an empty or invalid roster admits nobody. Only generic assets are served statically; app pages, scripts, translations, data files and APIs require approval. `preview.py` serves a locked notice only, not an alternate way to view the library. No separate Next.js or PostgreSQL service runs on Holm.

## What is upstream, and what is adapted?

The build reads upstream source at `dec8ab52576c3a6fec3b875e4b0ebd0305b96807`. The homepage component, header, footer, prompt cards, filter sidebar, category pills, interactive prompt content, variable modal, theme styles and translations are imported from that repository. Dependencies are installed only under `holm/`. The adapter bundles them locally; it does not rewrite upstream files or embed the hosted site.

[`ui/`](ui/) supplies browser routing, guest state, catalog queries and the list/detail page composition. [`bundle.mjs`](bundle.mjs) defines the framework integration points and packages local fonts, CSS and notices. The upstream self-host branding branch renders “Prompt Library.” Repository promotions, the mobile course video, and browser extension advertising are not packaged. Original project credits remain in the footer and notices. Internal navigation stays on the instance. Teams and Bots offer searchable public summaries and member links, not installable bundles or editable bots. Skills and Taste browse exact matches in the packaged prompt catalog; Tags and Categories have their original index/detail views over the packaged catalog. Promptmasters shows the upstream public leaderboard snapshot with period and sort controls, not votes cast on this instance. Contributor links show matching catalog prompts, not member accounts. Unported paths show a local unavailable page. Run/share actions that the visitor chooses may open external sites. The header uses Holm's same-origin account service for sign-in, account management and POST sign-out. Bookmarks for catalog prompts persist in per-member DS; `/collection` supports loading more and removal from a prompt's detail page. The Python preview does not serve member content. On Holm, no upstream account, password or production DB is used. The upstream TEXT form starts private. Choose **Create → Prompt**, or reopen your document from **Profile**. To publish its current text and display name on this installation, turn off **Private** and save. This creates a stable link within your installation, not an internet-public link; the owner’s edit URL and version history stay private. To withdraw, edit the published prompt, turn **Private** back on, and save. The public index and body are removed, including from fresh search and collection views. Withdrawal cannot recall copies already read or downloaded.

`api/private-prompts.js` keeps authoritative documents and history in member DS. `api/publication.js` updates public summaries and bodies atomically in shared DS, with a revision record preventing out-of-order delivery from restoring withdrawn text. Withdrawal revokes access before the private edit is committed. On an interrupted write the owner should reopen the prompt and review its actual visibility before retrying. Only an explicit public write can republish. The public index is limited to 500 active member publications, read in pages of 50 summaries. TEXT requests are bounded to 64 KiB, content to 32,768 characters, and owner history to five snapshots per page. Stale edits receive 409. Non-text authoring, collaborator lookup, version comparison/restore, voting, comments, AI search and translation are not implemented in this checkpoint. A matching component is not evidence of a working member feature.

See [the page-by-page parity ledger](PARITY.md) for working journeys, differences and open routes. On Holm, category subscriptions persist across sessions. The feed shows the latest 30 matching public catalog entries. The app's shared DS holds an indexed membership relation so it can atomically derive subscriber counts; only counts are public, and each member can read/change only their own subscriptions. The original category/tag page markup and guide are bundled locally. The pinned export does not contain a full category hierarchy or bot-category counts.

## Release scope

This build is a **self-hosted prompt library**, not the complete prompts.chat service. It supports browsing and copying the bundled catalog, variable substitution, collections, category subscriptions, and creating, editing, sharing and withdrawing TEXT prompts. Only the welcome page and generic assets are available before an approved member signs in.

Not included: live votes, comments and rankings; change requests or review; full author profiles, settings and moderation; non-TEXT authoring; editable or installable bots, teams and skill files; classifiers, chains and workflow graphs; developer/API tools and embeds; interactive book and kids lessons; operator-specific terms/privacy pages; and AI/provider integrations. Some directories and rankings are read-only snapshots. See [PARITY.md](PARITY.md) for individual routes and partial behaviors. The upstream Next.js deployment remains available for workflows outside this scope.

The build uses the upstream logo as the Holm symbol and generates the install icons locally. No published Git installer is verified yet. For a release, validate the **built package**, put that package at `holm/` in the tagged release tree, and test installing the remote tag on an unused host. An empty roster on a fresh install is expected to deny access. Do not package a real roster, login session, or operator credentials.

## Data and credits

Prompt bodies come from the pinned `prompts.csv` (3,259 records), **not** from a production database. [`metadata.json`](metadata.json) is a pinned, allowlisted subset of the public catalog export: 3,216 matching prompts have extra metadata such as a public ID, category, tags, contributor usernames, date, or vote count. Counts and ordering therefore differ from the live service. Bodies and card copy text are loaded from local JSON chunks. Searches cover titles, contributors, descriptions, excerpts, categories and tags; there is no semantic search or runtime sync.

For an intentional metadata refresh, download a public `prompts.json?full_content=true` export separately, then run `python3 holm/import_metadata.py /path/to/export.json`. Review the resulting diff before building. Never use an authenticated export or include account credentials. Files produced by `build.py` are ignored and regenerated.

`directories/` contains pinned public directory summaries normalized by `import_directories.py` (589 bots, 70 teams), three leaderboard periods without avatars, and skill/taste classifications for exact matches. No runtime directory lookup contacts the upstream service. `api/main.js` serves the leaderboard period requested by the original component from packaged JSON.

Created upstream by Fatih Kadir Akın and contributors. Upstream's [license split](../LICENSE) is [MIT](../LICENSE-MIT) for code/site-authored content and [CC0](../LICENSE-CC0) for prompt data. Bundled notices are under `web/notices/` in the package. This is an independent adapter, not the upstream hosted service.

## Verification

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

The catalog test compares each body with its exact CSV field. Browser tests exercise the homepage, filtering, desktop/mobile layouts, direct links, exact clipboard contents, variable substitution and reset, and backwards-compatible links. They reject page errors and unexpected external requests during that journey. Set `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` for an installed Chromium and `PROMPTS_QA` to save screenshots.

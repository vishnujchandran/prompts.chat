# prompts.chat Holm adapter — release test checklist

Use this for one candidate at a time. An unchecked box means **not verified for this candidate**, not necessarily broken. [PARITY.md](PARITY.md) tracks upstream feature gaps; [PERFORMANCE.md](PERFORMANCE.md) defines the benchmark. A working live site, a passing fixture, and a clean install from a public tag are three different results.

**Starting point (2026-12-04):** production generation 14 passed guest smoke and performance checks. The two-member bot/team workflow previously passed on a disposable Holm node. The verified `holm/v0.1.0` Git installer is older: it still preloads the catalog and requires roster approval. Do not use its receipt to sign off a newer build.

| Run date / tester | Source commit + package digest | Seed mode | Node / CLI versions | Environment | Evidence / failures |
|---|---|---|---|---|---|
| | | default / community | | fixture / real loopback / installed tag / production | |

**Safety:** use a guest and two ordinary synthetic members (A and B) in separate browser contexts. Run write, revocation, retry and restart tests only on an authorized disposable node. Production smoke is read-only unless separately approved. Keep credentials, member IDs and private prompt bodies out of shared evidence.

## 1. Build the package you intend to test

Run from the prompts.chat repository root. Use Python with Playwright and an installed Chromium for browser tests. Use a separate output directory for evidence; never put it in `holm/dist/package/`.

```sh
npm ci --prefix holm
QA_DIR=$(mktemp -d)
HOLM_BUNDLE_REPORT="$QA_DIR/default-meta.json" python3 holm/build.py
holm app validate holm/dist/package --spec-v1
python3 holm/tests/startup_budget.py "$QA_DIR/default-meta.json"
python3 holm/tests/catalog_test.py
python3 holm/tests/page_inventory.py
node --test holm/tests/publication-order.mjs
```

- [ ] **Default install:** zero imported prompts. Guest can reach Prompts, Bots, Teams and Skills. Empty directories show an empty state, not a 404 or invented records. No roster setup needed to browse or create a personal draft after sign-in.
- [ ] **Optional catalog:** build with `--include-community-catalog`; run `catalog_test.py --include-community-catalog` and the startup budget against that build’s metafile. All 3,259 bodies match the pinned CSV; search, variable substitution, copy and reload work. Imported names are attribution, not new Holm accounts.
- [ ] **Upgrade safety:** switch modes on the same disposable app ID. Local drafts and publications survive; a bookmark to an omitted seed entry resolves again when the seed is restored. Legacy restricted publications do not become public.
- [ ] **Release artifact:** rebuild in the intended mode after testing both (each build replaces `holm/dist/package/`). Record its digest. Confirm notices, identity assets and licenses are present; no real roster, secrets, browser state or QA artifacts are packaged.

## 2. Replay the critical journeys on real Holm storage

Set `ORIGIN` to the disposable `http://<app>.holm.localhost:<port>` and `APP_ID` to **its exact app ID**. Enable dev login only on loopback; restore its original setting after the run. `team_library.py` expects a fresh default install, so run it **before** creating records. Use the seeded build for tests that expect upstream prompts or categories.

| Done | Journey | Expected result / useful test |
|---|---|---|
| [ ] | Guest opens the library and tries a personal action | Public pages load; Create hands off to Holm login; `/api/collection` and `/api/me/prompts` return 401. `team_library.py "$ORIGIN"` (default); `organization.py "$ORIGIN" "$APP_ID"` (seeded). |
| [ ] | A signs in, opens Account, creates a private TEXT prompt, signs out and signs back in | A recovers the exact body. Guest cannot read it; B cannot read its current body or history, or edit it. Check direct URLs as well as lists. `private_prompts.py "$ORIGIN" "$APP_ID"`; also check the full Account round trip manually. |
| [ ] | A edits, publishes, then withdraws a prompt | Old private versions stay private. Guest sees only the released revision; after withdrawal the public API no longer serves it. A stale tab cannot undo withdrawal. `publication.py "$ORIGIN" "$APP_ID"` plus `publication-order.mjs`. |
| [ ] | A bookmarks a prompt and subscribes to a category | Save/reload/remove and subscribe/feed/unsubscribe persist across sessions. B’s collection and subscriptions are independent. Seeded: `member_collection.py` and `feed.py`, each with `"$ORIGIN" "$APP_ID"`. |
| [ ] | B proposes a title/text change to A’s published TEXT prompt | A sees the diff and can approve or reject. Retry/double acceptance creates exactly one version, stale approval fails, and withdrawal closes old review URLs. Run `text_review.py "$ORIGIN" "$APP_ID"`; no arguments uses fixtures only. Imported entries are read-only. |
| [ ] | A creates two public bots and one private bot | Public bots reopen with saved instructions; B and guest cannot find or read the private bot. B cannot edit A’s public bot. |
| [ ] | A creates a bot team, assigns roles and adds a directed handoff | Guest can open the team graph and inspect a member. A can edit the handoff; B cannot. Stale writes, self-handoffs and ineligible private bots are rejected. After an authorized restart, the edited handoff remains. Run `python3 holm/tests/bot_team_journey.py "$ORIGIN" "$APP_ID"`. **Without arguments this is only a fixture test.** |

“Teams” means **teams of bots**, not human invitations. Upstream owner/admin permissions and change proposals are separate parity checks.

## 3. Compare UI and performance

- [ ] Compare each in-scope route to the **pinned self-hosted build**, using the same content, role, theme and viewport. Only `/` is custom; Holm-hosted account screens are platform surfaces. Capture phone and desktop screenshots for empty, populated, loading and error states. An HTTP 200 or matching heading is not proof a workflow works.
- [ ] Delay requests and verify full-viewport loaders, reduced motion, no sideways scrolling, keyboard navigation and retry after failure. Use `page_loading.py` and `directory_loading.py` with `"$ORIGIN"`; use `loading.py` with a seeded catalog for prompt detail.
- [ ] Verify live controls, not just screenshots: platform filters survive reload, the optional Skills list paginates, and the Teams graph opens the correct bot by keyboard. `bots_skills.py` uses a fixture. `team_reference.py <reference-test-slug> <new-output-dir>` produces paired guest screenshots against the pinned loopback reference.
- [ ] Record cold **and** repeat readiness, transfer and layout shift for Prompts, Bots and Teams. Compare identical builds/data conditions using `perf_audit.py "$ORIGIN" "$QA_DIR/perf.json" --runs 3 --mobile --warm --routes /prompts /bots /bots/teams`. Fingerprinted assets should transfer no bytes on repeat; session, publication and private responses must remain `no-store`.

## 4. Release and parity sign-off

- [ ] Re-run the original self-host build, tests and Docker path where applicable. Record baseline failures separately from adapter regressions.
- [ ] Review [every route in the ledger](PARITY.md) and its corresponding API/action. Keep missing skill-file authoring/downloads, non-TEXT prompts, votes/comments, bot/team change review, team versions/install/export, settings/admin and other open routes marked **blocked** until tested or explicitly accepted as differences. Don’t mark full parity from the core smoke tests.
- [ ] From a fresh checkout of the **exact proposed release tag**, validate `./holm`. After publication is authorized, install the public tag on an unused host with `holm @<peer> app install github.com/<fork>/prompts.chat/holm@<version> --host <unused-host>`. Retain the receipt; compare commit, version and checksum with the tested package. Smoke-test that installed app, not the source checkout.
- [ ] After an authorized production update, record app ID, generation and rollback artifact. Use a fresh signed-out browser to verify public browsing, Teams login handoff and private API denial. Have a real member separately verify provider sign-in, Account, sign-out and draft recovery; do not substitute dev login for this result.

**Decision:** `not tested / blocked / verified for stated scope` · **Open issues:** … · **Evidence:** … · **Tester/date:** …

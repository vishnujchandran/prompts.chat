# prompts.chat performance audit — generation 13 vs local candidate

## Scope and method

Read-only guest navigation on production generation 13 first, then A/B tests on two fresh, unseeded installs of the production and candidate packages on the **same loopback Holm node**. Chromium, 390×844, English, reduced motion. Each cold visit gets a fresh browser context; repeat means a second navigation in the same context. `perf_audit.py` records navigation and resource timings, LCP, summed layout shifts during load, long tasks, and the time the expected heading and primary content/control are mounted. A skeleton alone does not count. No production writes or concurrent load test.

Live baseline (two visits per route, no network/CPU emulation): median cold ready `/` 0.51s, `/prompts` 2.83s, `/bots` 3.62s, `/bots/teams` 3.88s. The welcome page needed no JS. On one cold Bots trace shared JS was discovered at 1.45s, catalog/session/locale started at 2.38s, publications at 3.04s, and bot directory reads only at 3.36s. The entry and shared JS together were 1,207,945 decoded bytes; production used Brotli, but returned `private, no-store` for these build artifacts. These are samples, not field percentiles.

## Controlled results

Median of three cold and three repeat visits per route per build. CDP: 80ms latency, 750,000 bytes/s down, 180,000 up, 4× CPU slowdown. Times in seconds; transfer is whole-page Chromium transfer size in decimal kB (including headers). Decoded JS is not network transfer.

| Route | Cold ready before → after | Repeat ready | Cold LCP | Cold transfer | Repeat transfer |
|---|---:|---:|---:|---:|---:|
| `/prompts` | 2.986 → 1.277 | 2.625 → 0.469 | 3.028 → 1.320 | 1,604 → 497 | 1,542 → 110 |
| `/bots` | 3.071 → 1.281 | 2.708 → 0.459 | 3.112 → 1.324 | 1,601 → 493 | 1,539 → 106 |
| `/bots/teams` | 3.537 → 1.288 | 3.162 → 0.477 | 3.564 → 1.332 | 1,863 → 495 | 1,801 → 108 |

The guest Teams load shifted layout by 0.091 before and 0 in the final samples. Median long-task count stayed at two on cold navigations; this is not an INP measurement. Loopback did not compress the old handler-served JS/CSS; the production proxy already used Brotli. **Do not apply the loopback byte or time savings directly to production.** Remeasure there after an authorized deployment.

## Bottlenecks addressed

1. **Repeat downloads and handler overhead:** serve only build-manifest-approved hashed JS and CSS via Holm's native static handler, gzip on the test node, with immutable caching. The HTML page names the exact build, and modulepreloads cover static dependencies only. Old `/app.js` and `/style.css` URLs remain non-cacheable aliases. Sessions, publications, private records, catalog JSON and dynamic HTML do not inherit the immutable policy.
2. **Unrelated code on the critical path:** load authoring, presentation, documentation and the team graph on demand. A blank Teams directory no longer downloads the graph renderer or flashes a second full-page skeleton. On the empty Teams page decoded JS fell from 1.47 MB to 1.00 MB.
3. **Serial and unused API requests:** start independent route reads together. Bots does not wait for the publication listing or fetch teams; the default unseeded package does not fetch empty seed directories. Seeded bot and authoring routes can load vocabulary without the multi-megabyte seed catalog.

## Issues identified after the first pass (follow-up below)

- **Cold JS is still 996 kB decoded** on all three routes. Splitting reduced bytes but increased resource timing entries on cold Prompts from 12 to 25 (cached entries on repeat are not network requests). Profile shared chunks and group tiny dependencies before adding more split points.
- **Repeat visits still transfer ~106–110 kB** in this lab, predominantly locale strings and the public catalog/vocabulary. Version the public locale/terms independently if this remains material. Never share-cache identity, private prompts or published rows: audiences and withdrawal change over time.
- **Live server/network latency is unaddressed.** Document TTFB was roughly 0.47–0.55s on the live cold samples, vs ~0.081s in the emulated loopback test. Client changes cannot explain or remove that gap. Measure multiple regions before attributing it to the node, proxy or network.
- **Scale and signed-in performance remain unmeasured.** Publications are still read in sequential pages on routes that need them; optional community search may load many body chunks. Measure a realistically populated installation, editor save latency and populated graph interaction before optimizing those paths. The synthetic guest audit cannot establish production p75 LCP, INP, or backend capacity.

## Follow-up: listing JavaScript and repeat data transfers

Esbuild's metafile attributed **297,945 bytes of eagerly loaded code to Zod**. Bot display helpers shared a source module with form validators. The adapter now builds a hash-checked presentation-only view from the upstream declarations. Editors, the BOT conversion path and server-side writes retain the original validation. Grouping the less common editor routes and reference pages brought the final eager graph to **14 JS modules, 698,998 bytes**, versus 15 modules and 996,147 bytes in the first candidate. The trade-off is that entering one editor/reference route can download code shared with its siblings.

Only upstream UI translations and a field-allowlisted category/tag vocabulary gained fingerprinted JSON URLs. A repeat visit used the browser cache for all fingerprinted assets. `/api/session`, `/api/collection`, `/api/published`, HTML and `/data/catalog.json` remain `no-store`. The old locale URL redirects to its build-specific dictionary. No member or seed prompt body is in the immutable vocabulary.

Same mobile protocol as above; **before is a rerun of the previous optimized candidate**, not live production. Values are medians of three runs per state; transfer is whole-page kB.

| Route | Cold ready before → after | Repeat ready | Cold transfer | Repeat transfer |
|---|---:|---:|---:|---:|
| `/prompts` | 1.308 → 1.034 s | 0.486 → 0.338 s | 497 → 372 | 110 → 18 |
| `/bots` | 1.316 → 1.030 s | 0.483 → 0.345 s | 493 → 368 | 106 → 13 |
| `/bots/teams` | 1.329 → 1.023 s | 0.488 → 0.344 s | 495 → 369 | 108 → 15 |

Final cold LCP: 1.080 / 1.072 / 1.068 s respectively. These are **empty, signed-out local app** measurements. They do not resolve the production TTFB question or establish populated/signed-in latency. Those remain open. The portable build regression gate below checks for accidental eager validation imports, >750 kB eager JS, >16 eager modules, or unexpected immutable JSON files. Run it in both build modes.

```sh
HOLM_BUNDLE_REPORT=/tmp/prompt-library-meta.json python3 holm/build.py
python3 holm/tests/startup_budget.py /tmp/prompt-library-meta.json
```

## Reproduce

```sh
python3 holm/tests/perf_audit.py http://<test-app>.holm.localhost:4868 result.json \
  --runs 3 --mobile --warm --routes /prompts /bots /bots/teams
```

Compare identical content, node/CLI, viewport and throttling. Capture production only with low-volume read-only navigation. Keep raw timing artifacts and operator hostnames outside the deployable package.

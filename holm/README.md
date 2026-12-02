# prompts.chat on Holm

Browse the bundled [prompts.chat](https://github.com/f/prompts.chat) library without an account. Search by title, contributor, or excerpt, filter by format, then open a prompt and copy the original text. A link to the open prompt can be shared with someone on the same installation. This first release has no favorites, editing, voting, external AI calls, or live catalog sync.

## Build and preview

From the repository root, with Python 3 and the Holm CLI:

```sh
python3 holm/build.py
holm app validate holm/dist/package --spec-v1
python3 -m http.server 4173 --bind 127.0.0.1 --directory holm/dist/package/web
```

Open <http://127.0.0.1:4173/>. Serve `web/` for a static preview; `holm/dist/package/` is the complete deployable package. Clipboard access requires localhost or HTTPS. If a browser denies access, the app selects the text for manual copying.

## How it works

The English-language Holm UI is adapter-owned, not an export of the Next.js website. Sitemap, authentication, Prisma/Postgres, and the upstream application server are not required. The build reads the repository's `prompts.csv` without a network request. It validates the schema and creates a small browse/search record per prompt; full bodies are split into on-demand JSON files. A content-derived ID distinguishes duplicate titles. Changing a prompt's text, title, or contributor changes its link. Prompt content is untrusted plain text, never executable markup. Only intentionally public catalog data is packaged. The node stores no visitor searches or collections on behalf of the app.

Upstream baseline: `dec8ab52576c3a6fec3b875e4b0ebd0305b96807`. Credit to Fatih Kadir Akın and contributors. Upstream's [license split](../LICENSE) applies: [MIT](../LICENSE-MIT) for the code and site-authored content, [CC0](../LICENSE-CC0) for prompt data. Both notices ship with the package. This is an independent adapter.

## Verify

```sh
python3 holm/tests/catalog_test.py
# Optional: Python Playwright + Chromium (tests start their own loopback server)
python3 holm/tests/browser.py
# Or run the same checks against an app already deployed on a disposable local Holm node:
python3 holm/tests/browser.py http://prompt-library.holm.localhost:4868/
```

Run after building. The catalog check compares every body with its exact CSV field. Browser checks cover search, clipboard contents, unknown links, and navigation at desktop and phone widths. Set `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` for an installed Chromium and `PROMPTS_QA` to capture screenshots.

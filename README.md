# Prompt Library for Holm — v0.1.0

This is an independent adapter of [prompts.chat](https://github.com/f/prompts.chat), by Fatih Kadir Akın and contributors. Code/site content is MIT; prompt data is CC0. See the license files beside this README and dependency notices in `holm/web/notices/`.

`holm/` in this tag is the prebuilt app. It needs no Node.js, PostgreSQL or build step on the Holm node.

## Install on your own node

1. Choose an unused hostname you are authorized to install on.
2. Run `holm @<peer> app install github.com/vishnujchandran/prompts.chat/holm@v0.1.0 --host <host>` and note the returned app ID. To validate a checkout separately, run `holm app validate ./holm --spec-v1` from this release tree.
3. Open the welcome page and choose **Browse Prompts**. Sign in through the node's configured identity provider. An account not on the roster sees an access notice and its member ID. Give that ID privately to the administrator; never share passwords or session tokens.
4. On a **new install**, the administrator sets the initial roster: `holm @<peer> app env set <app-id> ORG_MEMBER_IDS '["<verified-member-id>"]'`. This sets the entire roster; on existing installations preserve other approved IDs. An empty or invalid list denies access. Refresh after approval.
5. Verify **Account** opens from the avatar. Return to the library, create a private TEXT prompt with synthetic content, and bookmark a catalog prompt. Sign out: the private URL must not show the text. Sign back in with the same account: reopen both the private prompt and the collection. Record pass/fail only, not personal details.

## Scope

Search and copy bundled prompts, fill variables, save collections, subscribe to categories, and write or share TEXT prompts on this installation. Personal drafts and their histories remain private. Sharing permits approved members of this installation to read the current text; withdrawing it does not recall copies. The homepage is public; browsing the library requires approval. No AI provider or upstream account is required.

Live voting/comments, non-TEXT authoring, change reviews, moderation, editable bots and teams, classifiers, and workflow graphs are not supported. See [PARITY.md](PARITY.md) for the full route inventory. Development instructions are in the [source used for this release](https://github.com/vishnujchandran/prompts.chat/tree/47726b63e9e2f2627c57066932afe18324f36cd8/holm).

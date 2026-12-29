# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

Plain static HTML/CSS, chosen by the owner, with a dependency-free build script (`build.mjs`) and web components for filtering and pagination (requested 2026-12-29).

The previous site was built with Hugo 0.158.0 and served through Micro.blog. Hosted on Cloudflare Workers (Worker `blog`), which builds and publishes each push to `main` (since 2026-12-29).

## Users

The primary user is the author, Aravind Kunnath ("AK"), a developer, architect and consultant with about two decades in software. The blog is mostly for the author: a public thinking notebook for connecting observations and working them into words. Other readers are welcome but are not the measure of success.

## Product Purpose

A mixed personal site at aravindkunnath.com that holds long posts and short notes, mainly but not only about software. It replaces the current blog at the same address and keeps everything already published there.

## Positioning

One person's working notebook: short fragments and long essays on software architecture, systems thinking, AI and how teams work, from the author's own practice.

## Operating Context

- As of late 2026 the author writes mostly short fragments because time is limited: "one fragment at a time, written as well as I can, and as short as it can be."
- Earlier posts are long essays, some several thousand words.
- Posts are hand-written HTML in `content/posts/`; `node build.mjs` generates the pages and feeds.

## Capabilities and Constraints

- Publishes long posts and short notes. Every entry on the current site has a title, including very short ones.
- All existing posts carry over at their existing URLs, in the form `/YYYY/MM/DD/slug/`.
- The current site also serves `/about/`, `/archive/`, `/feed.xml` and `/feed.json`.
- The current site uses the tags `ai`, `systems-thinking`, `architecture` and `java`.
- Some posts contain code blocks.
- Entries can be cross-posted to Bluesky, X, LinkedIn and Medium with `share.mjs`, run by hand after publishing (requested 2026-12-29).

Open decisions:

- Micro.blog links and features were removed at the owner's request (2026-12-29). Feed IDs now use aravindkunnath.com, so existing subscribers may see old posts as new once.
- Whether project pages are wanted (`seek`).

The empty Photos page was removed at the owner's request (2026-12-29); `/photos/` redirects to the home page.
- Tags on 13 of the 14 migrated posts were suggested during migration and await the author's review.

## Brand Commitments

- Site name: aravindkunnath.com. The current site header reads "Aravind Kunnath".
- Voice: first person, plain and reflective, as in the existing writing. Existing posts are the author's words and are not to be rewritten during migration.

## Evidence on Hand

Migrated from the live site on 2026-12-29: 14 posts in `content/posts/`, About in `content/pages/`, images and avatar in `static/images/`.

No testimonials, audience numbers or endorsements are on hand; do not invent any.

## Product Principles

- Writing comes first; the site exists to hold and revisit the author's thinking.
- A short note is a complete piece and should be cheap to publish.
- Long essays and short notes both belong, and neither should look like a lesser version of the other.
- Published addresses stay stable.
- Keep upkeep small enough that it never competes with writing time.

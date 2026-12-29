# aravindkunnath.com

## Write
    node build.mjs new "My title" "teams,ai"   # creates content/posts/<date>-my-title.html
    node build.mjs serve                       # preview at http://localhost:8788

Write HTML below the `<!-- ... -->` block. Images go in `static/images/`.
Don't change `slug` or `date` on published posts: links and feed readers depend on them.

Each build regenerates the home page, tag pages, archive, `feed.xml`, `feed.json` and sitemap.

## Deploy (Cloudflare Workers Builds)
Once the repository is connected, every push to `main` builds and publishes.
Keep unfinished posts on another branch.

- Build command: `node build.mjs`
- Deploy command: `npx wrangler deploy`
- Settings: `wrangler.jsonc`

## Cross-post
Publish (deploy) first, then:

    node share.mjs latest            # preview
    node share.mjs latest --post     # send

Targets: Bluesky, X, LinkedIn, Medium. Add `--to bluesky,linkedin` to pick some.
Keys go in `.env` (see `.env.example`). Add a `share:` line to an entry to word the post yourself.
Sent posts are recorded in `content/shared.json`; commit it so nothing is sent twice.

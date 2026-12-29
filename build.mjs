// Turns content/ into the static site in dist/. No dependencies.
//   node build.mjs                      build
//   node build.mjs new "Title" [tags]   start a new entry (tags: comma separated)
//   node share.mjs <slug|latest>        cross-post an entry (see share.mjs)
//   node build.mjs serve                build, then preview on http://localhost:8788
import { readFileSync, writeFileSync, readdirSync, mkdirSync, rmSync, cpSync, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { join, dirname, extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = dirname(fileURLToPath(import.meta.url));
const OUT = join(ROOT, 'dist');
const SITE = 'https://aravindkunnath.com';
const NAME = 'Aravind Kunnath';
const PER_PAGE = 10;
const MONTHS = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');
const [command, ...args] = process.argv.slice(2);

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const slugify = (s) => s.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f']/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const write = (path, text) => { const f = join(OUT, path); mkdirSync(dirname(f), { recursive: true }); writeFileSync(f, text); };

function read(file) {
  const m = readFileSync(file, 'utf8').match(/^<!--\r?\n([\s\S]*?)\r?\n-->\r?\n?([\s\S]*)$/);
  if (!m) throw new Error(`${file}: must start with a <!-- title: ... --> block`);
  const meta = Object.fromEntries(m[1].split(/\r?\n/).filter(Boolean).map((l) => [l.slice(0, l.indexOf(':')).trim(), l.slice(l.indexOf(':') + 1).trim()]));
  if (!meta.title) throw new Error(`${file}: missing title`);
  return { ...meta, body: m[2].trim(), file };
}

function loadPosts() {
  const dir = join(ROOT, 'content/posts');
  const seen = new Set();
  return readdirSync(dir).filter((f) => f.endsWith('.html')).map((f) => {
    const p = read(join(dir, f));
    if (!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d[+-]\d\d:\d\d$/.test(p.date || '')) throw new Error(`${f}: date must look like 2026-12-29T09:00:00-05:00`);
    p.slug ||= slugify(p.title);
    if (!p.slug) throw new Error(`${f}: add a slug line`);
    p.path = `/${p.date.slice(0, 10).replace(/-/g, '/')}/${p.slug}/`;
    if (seen.has(p.path)) throw new Error(`${f}: another entry already uses ${p.path}`);
    seen.add(p.path);
    p.id ||= SITE + p.path;
    p.tags = [...new Set((p.tags || '').split(',').map(slugify).filter(Boolean))];
    const words = p.body.replace(/<[^>]+>/g, ' ').split(/\s+/).filter(Boolean).length;
    p.note = words < 300;
    p.length = p.note ? 'note' : `${Math.round(words / 230)} min`;
    const [y, m, d] = p.date.slice(0, 10).split('-');
    p.day = `${Number(d)} ${MONTHS[m - 1]} ${y}`;
    return p;
  }).sort((a, b) => Date.parse(b.date) - Date.parse(a.date));
}

function layout({ title, main, path }) {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<link rel="canonical" href="${SITE}${path}">
<link rel="icon" href="/favicon.png">
<link rel="alternate" type="application/rss+xml" title="${NAME}" href="${SITE}/feed.xml">
<link rel="alternate" type="application/feed+json" title="${NAME}" href="${SITE}/feed.json">
<link rel="site.standard.publication" href="at://did:plc:nqkpgpc77to7n2yiieyoh34s/site.standard.publication/3n2ahddazoj2n">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Alegreya:ital,wght@0,400;0,500;0,700;1,400&family=Alegreya+Sans:wght@400;700&display=swap">
<link rel="stylesheet" href="/site.css">
<script>try{const t=localStorage.getItem('theme');if(t)document.documentElement.dataset.theme=t}catch{}</script>
<script type="module" src="/components.js"></script>
</head>
<body>
<div class="wrap">
<header class="site">
<p class="name"><a href="/">${NAME}</a></p>
<nav aria-label="Main"><a href="/about/">About</a><a href="/archive/">Archive</a><button type="button" class="theme-toggle" hidden></button></nav>
</header>
<main>
${main}
</main>
<footer class="site">
<a href="/feed.xml">RSS</a><a href="/feed.json">JSON Feed</a>
<form action="https://duckduckgo.com/" role="search"><input type="hidden" name="sites" value="${SITE}/"><input type="search" name="q" aria-label="Search this site" placeholder="Search, then press Enter"></form>
</footer>
</div>
</body>
</html>
`;
}

const tagLinks = (tags) => tags.map((t) => `<a href="/categories/${t}/" data-tag="${t}">${t}</a>`).join('');

const row = (p) => `<article class="row${p.note ? ' note' : ''}" data-tags="${p.tags.join(' ')}">
<div class="loom" aria-hidden="true"></div>
<div class="body"><h2><a href="${p.path}">${esc(p.title)}</a></h2>${p.tags.length ? `<p class="tags">${tagLinks(p.tags)}</p>` : ''}</div>
<p class="when"><time datetime="${p.date}">${p.day}</time> · ${p.length}</p>
</article>`;

// Every entry is in the HTML; <post-list> only hides, pages and draws threads.
function listing(posts, ranked, tag) {
  const chips = ranked.map(([t, n]) => `<li><a href="/categories/${t}/" data-tag="${t}">${t}<small>${n}</small></a></li>`).join('');
  const shown = tag ? posts.filter((p) => p.tags.includes(tag)) : posts;
  return `<h1 class="visually-hidden">${tag ? `Entries tagged ${tag}` : 'All entries'}</h1>
<tag-filter><ul>${chips}</ul></tag-filter>
<post-list per-page="${PER_PAGE}"${tag ? ` tag="${tag}"` : ''}>
<p class="status" role="status">${tag ? `${shown.length} tagged ${tag} · <a href="/">show all</a>` : ''}</p>
<div class="row heads"><div class="loom"></div></div>
${(tag ? shown : posts).map(row).join('\n')}
<post-pager></post-pager>
</post-list>`;
}

function article(p, newer, older) {
  return `<article class="prose">
<h1>${esc(p.title)}</h1>
<p class="meta"><time datetime="${p.date}">${p.day}</time> · ${p.length} <button type="button" class="focus-toggle" aria-pressed="false" hidden>Focus</button></p>
${p.tags.length ? `<p class="tags">${tagLinks(p.tags)}</p>` : ''}
${p.body}
<p class="byline"><img src="/images/avatar.jpg" width="48" height="48" alt=""> ${NAME}</p>
<nav class="adjacent" aria-label="More entries">${older ? `<a href="${older.path}">Older: ${esc(older.title)}</a>` : '<span></span>'}${newer ? `<a href="${newer.path}">Newer: ${esc(newer.title)}</a>` : ''}</nav>
</article>`;
}

// Feed readers need absolute addresses.
const absolute = (html) => html.replace(/(src|href)="\/(?!\/)/g, `$1="${SITE}/`);

function rfc822(iso) {
  const wall = new Date(iso.slice(0, 19) + 'Z').toUTCString().replace('GMT', '');
  return wall + iso.slice(19).replace(':', '');
}

function feeds(posts) {
  const items = posts.map((p) => `<item>
<title>${esc(p.title)}</title>
<link>${SITE}${p.path}</link>
<pubDate>${rfc822(p.date)}</pubDate>
<guid isPermaLink="${p.id === SITE + p.path}">${esc(p.id)}</guid>
${p.tags.map((t) => `<category>${t}</category>`).join('')}
<description>${esc(absolute(p.body))}</description>
</item>`).join('\n');
  write('feed.xml', `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
<channel>
<title>${NAME}</title>
<link>${SITE}/</link>
<description>${NAME}</description>
<language>en</language>
${posts[0] ? `<lastBuildDate>${rfc822(posts[0].date)}</lastBuildDate>` : ''}
${items}
</channel>
</rss>
`);
  write('feed.json', JSON.stringify({
    version: 'https://jsonfeed.org/version/1', title: NAME, icon: `${SITE}/images/avatar.jpg`,
    home_page_url: `${SITE}/`, feed_url: `${SITE}/feed.json`,
    items: posts.map((p) => ({ id: p.id, title: p.title, content_html: absolute(p.body), date_published: p.date, url: SITE + p.path, ...(p.tags.length && { tags: p.tags }) })),
  }, null, 2));
}

function build() {
  const posts = loadPosts();
  const counts = new Map();
  posts.forEach((p) => p.tags.forEach((t) => counts.set(t, (counts.get(t) || 0) + 1)));
  const ranked = [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));

  rmSync(OUT, { recursive: true, force: true });
  cpSync(join(ROOT, 'static'), OUT, { recursive: true });
  cpSync(join(ROOT, 'src'), OUT, { recursive: true });

  const paths = [];
  const page = (path, title, main) => { paths.push(path); write(path + 'index.html', layout({ title, main, path })); };

  page('/', NAME, listing(posts, ranked));
  posts.forEach((p, i) => page(p.path, `${p.title} · ${NAME}`, article(p, posts[i - 1], posts[i + 1])));
  ranked.forEach(([t]) => page(`/categories/${t}/`, `${t} · ${NAME}`, listing(posts, ranked, t)));
  page('/categories/', `Tags · ${NAME}`, `<article class="prose"><h1>Tags</h1><ul>${ranked.map(([t, n]) => `<li><a href="/categories/${t}/">${t}</a> (${n})</li>`).join('')}</ul></article>`);

  const years = [...new Set(posts.map((p) => p.date.slice(0, 4)))];
  page('/archive/', `Archive · ${NAME}`, `<article class="prose"><h1>Archive</h1><p class="tags">${tagLinks(ranked.map(([t]) => t))}</p>${years.map((y) => `<h2>${y}</h2><ul class="archive">${posts.filter((p) => p.date.startsWith(y)).map((p) => `<li><time datetime="${p.date}">${p.day.slice(0, -5)}</time> <a href="${p.path}">${esc(p.title)}</a></li>`).join('')}</ul>`).join('')}</article>`);

  for (const f of readdirSync(join(ROOT, 'content/pages')).filter((f) => f.endsWith('.html'))) {
    const p = read(join(ROOT, 'content/pages', f));
    page(`/${f.slice(0, -5)}/`, `${p.title} · ${NAME}`, `<article class="prose"><h1>${esc(p.title)}</h1>${p.body}</article>`);
  }

  write('404.html', layout({ title: `Not found · ${NAME}`, path: '/404.html', main: '<article class="prose"><h1>Page not found</h1><p>Try the <a href="/archive/">archive</a>.</p></article>' }));
  feeds(posts);
  write('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${paths.map((p) => `<url><loc>${SITE}${p}</loc></url>`).join('\n')}\n</urlset>\n`);
  write('robots.txt', `User-agent: *\nDisallow:\nSitemap: ${SITE}/sitemap.xml\n`);
  write('_redirects', ['/index.xml', '/rss.xml', '/atom.xml'].map((p) => `${p} /feed.xml 301`).join('\n') + '\n/photos/ / 301\n');
  console.log(`Built ${posts.length} entries, ${paths.length} pages → dist/`);
}

function create(title, tags = '') {
  if (!title || !slugify(title)) throw new Error('Usage: node build.mjs new "Title" [tag,tag]');
  const now = new Date();
  const two = (n) => String(Math.floor(Math.abs(n))).padStart(2, '0');
  const off = -now.getTimezoneOffset();
  const day = `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`;
  const date = `${day}T${two(now.getHours())}:${two(now.getMinutes())}:${two(now.getSeconds())}${off < 0 ? '-' : '+'}${two(off / 60)}:${two(off % 60)}`;
  const file = join(ROOT, 'content/posts', `${day}-${slugify(title)}.html`);
  if (existsSync(file)) throw new Error(`${file} already exists`);
  writeFileSync(file, `<!--\ntitle: ${title}\ndate: ${date}\nslug: ${slugify(title)}\ntags: ${tags}\n-->\n<p></p>\n`);
  console.log(`Created ${file}\nWrite inside it, then commit (or run: node build.mjs serve).`);
}

function serve() {
  const types = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json', '.xml': 'application/xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.txt': 'text/plain' };
  createServer((req, res) => {
    let f = resolve(OUT, '.' + decodeURIComponent(new URL(req.url, 'http://x').pathname));
    if (f !== OUT && !f.startsWith(OUT + sep)) f = OUT;
    if (existsSync(f) && statSync(f).isDirectory()) f = join(f, 'index.html');
    const ok = existsSync(f);
    if (!ok) f = join(OUT, '404.html');
    res.writeHead(ok ? 200 : 404, { 'content-type': types[extname(f)] || 'application/octet-stream' });
    res.end(readFileSync(f));
  }).listen(8788, '127.0.0.1', () => console.log('Preview: http://localhost:8788 (restart after editing)'));
}

export { loadPosts, absolute, ROOT, SITE };

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (command === 'new') create(...args);
  else { build(); if (command === 'serve') serve(); }
}

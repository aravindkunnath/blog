// Cross-posts one published entry. Previews by default; nothing is sent without --post.
//   node share.mjs latest                          preview every platform
//   node share.mjs <slug> --post                   send to every platform set up in .env
//   node share.mjs <slug> --to bluesky,x --post    send to some of them
// The text is the entry's "share:" line, or its title, followed by its link.
import { createHmac, randomBytes } from 'node:crypto';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadPosts, absolute, ROOT, SITE } from './build.mjs';

const LOG = join(ROOT, 'content/shared.json');

async function call(url, { headers = {}, body, ...rest } = {}) {
  const res = await fetch(url, {
    ...rest,
    method: body ? 'POST' : 'GET',
    headers: { ...(body && { 'content-type': 'application/json' }), ...headers },
    body: body && JSON.stringify(body),
    signal: AbortSignal.timeout(30000),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`${new URL(url).host} answered ${res.status}: ${text.slice(0, 300)}`);
  return { headers: res.headers, data: text ? JSON.parse(text) : {} };
}

export function oauthSignature(method, url, params, consumerSecret, tokenSecret) {
  const enc = (s) => encodeURIComponent(s).replace(/[!'()*]/g, (c) => '%' + c.charCodeAt(0).toString(16).toUpperCase());
  const query = Object.keys(params).sort().map((k) => `${enc(k)}=${enc(params[k])}`).join('&');
  const base = [method, enc(url), enc(query)].join('&');
  return createHmac('sha1', `${enc(consumerSecret)}&${enc(tokenSecret)}`).update(base).digest('base64');
}

const graphemes = (s) => [...new Intl.Segmenter().segment(s)].length;

const platforms = {
  bluesky: {
    needs: ['BLUESKY_HANDLE', 'BLUESKY_APP_PASSWORD'],
    check({ text }) { if (graphemes(text) > 300) throw new Error('over 300 characters; shorten the share: line'); },
    async send({ text, message, url }, env) {
      const host = 'https://bsky.social/xrpc';
      const { data: s } = await call(`${host}/com.atproto.server.createSession`, { body: { identifier: env.BLUESKY_HANDLE, password: env.BLUESKY_APP_PASSWORD } });
      // Link positions are counted in UTF-8 bytes.
      const start = Buffer.byteLength(text.slice(0, text.indexOf(url)));
      const { data } = await call(`${host}/com.atproto.repo.createRecord`, {
        headers: { authorization: `Bearer ${s.accessJwt}` },
        body: {
          repo: s.did, collection: 'app.bsky.feed.post',
          record: {
            $type: 'app.bsky.feed.post', text, createdAt: new Date().toISOString(), langs: ['en'],
            facets: [{ index: { byteStart: start, byteEnd: start + Buffer.byteLength(url) }, features: [{ $type: 'app.bsky.richtext.facet#link', uri: url }] }],
            embed: { $type: 'app.bsky.embed.external', external: { uri: url, title: message, description: 'aravindkunnath.com' } },
          },
        },
      });
      return `https://bsky.app/profile/${s.did}/post/${data.uri.split('/').pop()}`;
    },
  },
  x: {
    needs: ['X_API_KEY', 'X_API_SECRET', 'X_ACCESS_TOKEN', 'X_ACCESS_SECRET'],
    // X counts any link as 23 characters.
    check({ message }) { if ([...message].length + 2 + 23 > 280) throw new Error('over 280 characters; shorten the share: line'); },
    async send({ text }, env) {
      const url = 'https://api.x.com/2/tweets';
      const oauth = {
        oauth_consumer_key: env.X_API_KEY, oauth_nonce: randomBytes(16).toString('hex'), oauth_signature_method: 'HMAC-SHA1',
        oauth_timestamp: String(Math.floor(Date.now() / 1000)), oauth_token: env.X_ACCESS_TOKEN, oauth_version: '1.0',
      };
      oauth.oauth_signature = oauthSignature('POST', url, oauth, env.X_API_SECRET, env.X_ACCESS_SECRET);
      const authorization = 'OAuth ' + Object.entries(oauth).map(([k, v]) => `${k}="${encodeURIComponent(v)}"`).join(', ');
      const { data } = await call(url, { headers: { authorization }, body: { text } });
      return `https://x.com/i/status/${data.data.id}`;
    },
  },
  linkedin: {
    needs: ['LINKEDIN_ACCESS_TOKEN'],
    check({ text }) { if (text.length > 3000) throw new Error('over 3000 characters; shorten the share: line'); },
    async send({ text, message, url }, env) {
      const authorization = `Bearer ${env.LINKEDIN_ACCESS_TOKEN}`;
      const { data: me } = await call('https://api.linkedin.com/v2/userinfo', { headers: { authorization } });
      const { headers } = await call('https://api.linkedin.com/rest/posts', {
        headers: { authorization, 'linkedin-version': env.LINKEDIN_VERSION || '202611', 'x-restli-protocol-version': '2.0.0' },
        body: {
          author: `urn:li:person:${me.sub}`,
          commentary: text.replace(/[\\|{}@[\]()<>#*_~]/g, '\\$&'),
          visibility: 'PUBLIC',
          distribution: { feedDistribution: 'MAIN_FEED', targetEntities: [], thirdPartyDistributionChannels: [] },
          content: { article: { source: url, title: message } },
          lifecycleState: 'PUBLISHED',
          isReshareDisabledByAuthor: false,
        },
      });
      return `https://www.linkedin.com/feed/update/${headers.get('x-restli-id')}/`;
    },
  },
  medium: {
    // Medium issues no new API tokens. With an older token this saves a draft;
    // without one it prints the steps for Medium's import tool.
    needs: [],
    check() {},
    manual: (env, { url }) => !env.MEDIUM_TOKEN && `open https://medium.com/p/import and paste ${url}`,
    async send({ post, url }, env) {
      const headers = { authorization: `Bearer ${env.MEDIUM_TOKEN}` };
      const { data: me } = await call('https://api.medium.com/v1/me', { headers });
      const { data } = await call(`https://api.medium.com/v1/users/${me.data.id}/posts`, {
        headers,
        body: { title: post.title, contentFormat: 'html', content: `<h1>${post.title.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</h1>\n${absolute(post.body)}`, canonicalUrl: url, tags: post.tags.slice(0, 5), publishStatus: 'draft' },
      });
      return data.data.url;
    },
  },
};

async function main(args) {
  if (existsSync(join(ROOT, '.env'))) process.loadEnvFile(join(ROOT, '.env'));
  const env = process.env;
  const send = args.includes('--post');
  const to = args.indexOf('--to');
  const names = to < 0 ? Object.keys(platforms) : (args[to + 1] || '').split(',');
  const unknown = names.filter((n) => !Object.hasOwn(platforms, n));
  if (unknown.length) throw new Error(`Unknown platform "${unknown}". Choose from ${Object.keys(platforms)}`);
  const [wanted] = args.filter((a, i) => !a.startsWith('--') && (to < 0 || i !== to + 1));
  if (!wanted) throw new Error('Usage: node share.mjs <slug|latest> [--to bluesky,x,linkedin,medium] [--post]');

  const posts = loadPosts();
  const post = wanted === 'latest' ? posts[0] : posts.find((p) => p.slug === wanted || p.path === wanted);
  if (!post) throw new Error(`No entry with slug "${wanted}"`);
  const url = SITE + post.path;
  const message = post.share || post.title;
  const entry = { post, url, message, text: `${message}\n\n${url}` };
  console.log(`${entry.text}\n`);

  // Never link to a page that is not live yet.
  if (send) await fetch(url, { method: 'HEAD', signal: AbortSignal.timeout(30000) }).then((r) => {
    if (!r.ok) throw new Error(`${url} answered ${r.status}. Deploy first, then share.`);
  });

  const log = existsSync(LOG) ? JSON.parse(readFileSync(LOG, 'utf8')) : {};
  for (const name of names) {
    const p = platforms[name];
    const say = (s) => console.log(`${name.padEnd(9)}${s}`);
    try {
      if (log[post.path]?.[name]) { say(`already shared: ${log[post.path][name]}`); continue; }
      const manual = p.manual?.(env, entry);
      if (manual) { say(manual); continue; }
      const missing = p.needs.filter((k) => !env[k]);
      p.check(entry);
      if (missing.length) { say(`not set up (add ${missing.join(', ')} to .env)`); continue; }
      if (!send) { say(name === 'medium' ? 'ready: would save a draft' : 'ready: would post'); continue; }
      const link = await p.send(entry, env);
      (log[post.path] ||= {})[name] = link;
      writeFileSync(LOG, JSON.stringify(log, null, 2) + '\n'); // saved at once, so a re-run never repeats it
      say(`done: ${link}`);
    } catch (error) {
      process.exitCode = 1;
      say(`failed: ${error.message}${send ? '. Check the account before retrying.' : ''}`);
    }
  }
  if (!send) console.log('\nPreview only. Add --post to send.');
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main(process.argv.slice(2));

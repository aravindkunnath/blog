// Filtering, pagination and the woven threads. Without JavaScript every entry
// stays listed and tag links go to the /categories/<tag>/ pages.
// Defined in site.css so they follow the theme.
const COLOURS = [1, 2, 3, 4, 5].map((n) => `var(--thread-${n})`);
const MORE = 'var(--thread-more)';
const tagUrl = (t) => `/categories/${t}/`;

const el = (tag, attrs = {}, ...children) => {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  node.append(...children);
  return node;
};

// The tag list. Its links are real; <post-list> intercepts them on the home page.
class TagFilter extends HTMLElement {
  get tags() { return [...this.querySelectorAll('a[data-tag]')].map((a) => a.dataset.tag); }
  show(active, colours) {
    for (const a of this.querySelectorAll('a[data-tag]')) {
      const { tag } = a.dataset;
      if (tag === active) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
      a.toggleAttribute('data-thread', colours.has(tag));
      a.style.setProperty('--c', colours.get(tag) || MORE);
    }
  }
}

class PostPager extends HTMLElement {
  show(page, pages, url) {
    this.replaceChildren();
    if (pages < 2) return;
    const link = (n, text, extra = {}) => el('a', { href: url(n), 'data-page': n, ...extra }, text);
    const nav = el('nav', { 'aria-label': 'Pages' });
    if (page > 1) nav.append(link(page - 1, 'Newer'));
    for (let n = 1; n <= pages; n++) nav.append(link(n, String(n), n === page ? { 'aria-current': 'page' } : {}));
    if (page < pages) nav.append(link(page + 1, 'Older'));
    this.append(nav);
  }
}

class PostList extends HTMLElement {
  connectedCallback() {
    this.rows = [...this.querySelectorAll('article.row')];
    this.filter = document.querySelector('tag-filter');
    this.pager = this.querySelector('post-pager');
    this.status = this.querySelector('.status');
    this.fixed = this.getAttribute('tag'); // set on category pages
    this.perPage = Number(this.getAttribute('per-page')) || 10;
    // Most used first; the order comes from the build.
    this.ranked = this.filter.tags;
    this.onClick = (e) => this.click(e);
    this.onPop = () => this.render();
    document.addEventListener('click', this.onClick);
    addEventListener('popstate', this.onPop);
    this.render();
  }

  disconnectedCallback() {
    document.removeEventListener('click', this.onClick);
    removeEventListener('popstate', this.onPop);
  }

  get state() {
    const q = new URLSearchParams(location.search);
    const tag = this.fixed || (this.ranked.includes(q.get('tag')) ? q.get('tag') : null);
    return { tag, page: Math.max(1, parseInt(q.get('page'), 10) || 1) };
  }

  url(tag, page) {
    const q = new URLSearchParams();
    if (tag && !this.fixed) q.set('tag', tag);
    if (page > 1) q.set('page', page);
    return location.pathname + (q.size ? `?${q}` : '');
  }

  click(e) {
    if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = e.target.closest('a[data-page], a[data-tag], a[data-all]');
    if (!a || (this.fixed && !a.dataset.page)) return;
    e.preventDefault();
    const now = this.state;
    const next = a.dataset.page ? this.url(now.tag, Number(a.dataset.page))
      : this.url(a.dataset.tag === now.tag ? null : a.dataset.tag, 1);
    history.pushState(null, '', next);
    this.render();
    if (a.dataset.page || !this.filter.contains(a)) this.filter.scrollIntoView();
  }

  threads(tag) {
    if (!tag) return this.ranked.slice(0, 5);
    const together = new Map();
    for (const row of this.rows) {
      const tags = row.dataset.tags.split(' ');
      if (tags.includes(tag)) tags.filter((t) => t !== tag).forEach((t) => together.set(t, (together.get(t) || 0) + 1));
    }
    const others = [...together].sort((a, b) => b[1] - a[1] || this.ranked.indexOf(a[0]) - this.ranked.indexOf(b[0]));
    return [tag, ...others.slice(0, 4).map(([t]) => t)];
  }

  render() {
    const { tag, page: wanted } = this.state;
    const matches = this.rows.filter((r) => !tag || r.dataset.tags.split(' ').includes(tag));
    const pages = Math.max(1, Math.ceil(matches.length / this.perPage));
    const page = Math.min(wanted, pages);
    const visible = new Set(matches.slice((page - 1) * this.perPage, page * this.perPage));
    const threads = this.threads(tag);
    // A tag keeps its colour on every view.
    const colours = new Map(threads.map((t) => [t, COLOURS[this.ranked.indexOf(t) % COLOURS.length]]));

    for (const row of this.rows) {
      row.hidden = !visible.has(row);
      if (!row.hidden) this.weave(row, threads, colours);
    }
    this.heads(threads, colours);
    this.filter.show(tag, colours);
    this.pager.show(page, pages, (n) => this.url(tag, n));
    this.status.replaceChildren();
    if (tag) this.status.append(`${matches.length} tagged ${tag} · `, el('a', { href: '/', 'data-all': '' }, 'show all'));
    this.classList.add('woven');
  }

  weave(row, threads, colours) {
    const tags = row.dataset.tags.split(' ').filter(Boolean);
    const rest = tags.filter((t) => !colours.has(t));
    const cell = (colour, tag, title) => {
      const td = el('span', { class: 'thread' });
      if (colour) td.style.setProperty('--c', colour);
      if (tag) td.append(el('a', { class: 'knot', href: tagUrl(tag), 'data-tag': tag, title, tabindex: '-1' }));
      return td;
    };
    const cells = Array.from({ length: 5 }, (_, i) => {
      const t = threads[i];
      return cell(colours.get(t), tags.includes(t) ? t : null, t);
    });
    cells.push(cell(MORE, rest[0], rest.join(', ')));
    row.querySelector('.loom').replaceChildren(...cells);
    const links = [...row.querySelectorAll('.tags a')];
    links.forEach((a) => a.toggleAttribute('data-threaded', colours.has(a.dataset.tag)));
    row.querySelector('.tags')?.toggleAttribute('data-all-threaded', !rest.length);
  }

  heads(threads, colours) {
    const names = Array.from({ length: 5 }, (_, i) => {
      const t = threads[i];
      if (!t) return el('span');
      const a = el('a', { href: tagUrl(t), 'data-tag': t }, t);
      a.style.setProperty('--c', colours.get(t));
      return a;
    });
    const more = el('a', { href: '/categories/' }, 'more');
    more.style.setProperty('--c', MORE);
    this.querySelector('.heads .loom').replaceChildren(...names, more);
  }
}

customElements.define('tag-filter', TagFilter);
customElements.define('post-pager', PostPager);
customElements.define('post-list', PostList);

// Light or dark: follows the system until the reader picks one.
const root = document.documentElement;
const systemDark = matchMedia('(prefers-color-scheme: dark)');
const isDark = () => (root.dataset.theme ? root.dataset.theme === 'dark' : systemDark.matches);
const themeButton = document.querySelector('.theme-toggle');
const label = () => { themeButton.textContent = isDark() ? 'Light' : 'Dark'; themeButton.setAttribute('aria-label', `Switch to ${themeButton.textContent.toLowerCase()} mode`); };
themeButton.addEventListener('click', () => {
  root.dataset.theme = isDark() ? 'light' : 'dark';
  try { localStorage.setItem('theme', root.dataset.theme); } catch {}
  label();
});
systemDark.addEventListener('change', label);
label();
themeButton.hidden = false;

// Distraction free reading, on entries only. Escape leaves it.
const focusButton = document.querySelector('.focus-toggle');
if (focusButton) {
  const focus = (on) => {
    root.toggleAttribute('data-focus', on);
    focusButton.setAttribute('aria-pressed', String(on));
    focusButton.textContent = on ? 'Exit focus' : 'Focus';
  };
  focusButton.addEventListener('click', () => focus(!root.hasAttribute('data-focus')));
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && root.hasAttribute('data-focus')) focus(false); });
  focusButton.hidden = false;
}

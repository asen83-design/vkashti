/* Вкъщи — семейна платформа. v1: Пазаруване.  Създадено от Asen Dimitrov. */
'use strict';
(() => {
// ================= constants =================
const PEOPLE = {
  a: { name: 'Асен', cls: 'c-a' },
  g: { name: 'Галя', cls: 'c-g' },
  k: { name: 'Крисия', cls: 'c-k' },
};
const GROUPS = { food: 'Храни', drug: 'Дрогерии и аптеки', home: 'Дом и техника', other: 'Други' };
const DEFAULT_STORES = [
  ['lidl', 'Lidl', 'lidl.bg', '#0050AA', 'food'],
  ['kaufland', 'Kaufland', 'kaufland.bg', '#E10915', 'food'],
  ['billa', 'Billa', 'billa.bg', '#F5C400', 'food'],
  ['tmarket', 'T Market', 'tmarket.bg', '#E30613', 'food'],
  ['fantastico', 'Фантастико', 'fantastico.bg', '#E41E26', 'food'],
  ['metro', 'Metro', 'metro.bg', '#003D7D', 'food'],
  ['dm', 'dm', 'dm-drogeriemarkt.bg', '#1E3C8C', 'drug'],
  ['lilly', 'Лили', 'lillydrogerie.bg', '#2E9AD6', 'drug'],
  ['subra', 'Субра', 'subra.bg', '#1C3F94', 'drug'],
  ['mareshki', 'Марешки', '', '#1E9E5A', 'drug'],
  ['sopharmacy', 'SOpharmacy', '', '#2AA84A', 'drug'],
  ['praktiker', 'Praktiker', 'praktiker.bg', '#1D4F9C', 'home'],
  ['bricolage', 'Mr. Bricolage', 'mr-bricolage.bg', '#E2231A', 'home'],
  ['jysk', 'JYSK', 'jysk.bg', '#143C8C', 'home'],
  ['technopolis', 'Технополис', 'technopolis.bg', '#E4202E', 'home'],
].map(([id, name, domain, color, grp], i) => ({ id, name, domain, color, grp, ord: i + 1, hidden: false }));
/** Logos of the built-in stores ship with the app (work offline and inside the preview). */
const BUNDLED = new Set(['lidl.bg', 'kaufland.bg', 'billa.bg', 'tmarket.bg', 'fantastico.bg', 'metro.bg', 'dm-drogeriemarkt.bg', 'lillydrogerie.bg', 'subra.bg', 'praktiker.bg', 'mr-bricolage.bg', 'jysk.bg', 'technopolis.bg']);
const COLORS = ['#0F6E6A', '#2F7BF6', '#F0569A', '#F5B819', '#FF8A1F', '#18B67A', '#8B5E3C', '#6B7A3A', '#7A4FD1', '#3A4352'];
const DAY = 864e5;
/** The family's Supabase project. The publishable key is meant to be public (Supabase: "can be safely shared publicly");
 *  the data is protected by the family code + Row Level Security. */
const PROJECT = { url: 'https://ohsqdqcqhzhuvsebdzof.supabase.co', key: 'sb_publishable_iTECMs1liPQX8YVjR7LwsA_ev7m7eRS' };

// ================= helpers =================
const $ = (s, r = document) => r.querySelector(s);
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2));
const nowIso = () => new Date().toISOString();
const LS = {
  get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode */ } },
};
const initials = (name) => {
  const w = String(name || '?').trim().split(/\s+/);
  return (w.length > 1 ? w[0][0] + w[1][0] : w[0].slice(0, 2)).toUpperCase();
};
const DAYS = ['Неделя', 'Понеделник', 'Вторник', 'Сряда', 'Четвъртък', 'Петък', 'Събота'];
const MONTHS = ['януари', 'февруари', 'март', 'април', 'май', 'юни', 'юли', 'август', 'септември', 'октомври', 'ноември', 'декември'];
const longDate = (d) => `${DAYS[d.getDay()]}, ${d.getDate()} ${MONTHS[d.getMonth()]}`;
function greeting(d) { const h = d.getHours(); return h < 11 ? 'Добро утро' : h < 18 ? 'Добър ден' : 'Добър вечер'; }
function ago(iso) {
  const m = Math.round((Date.now() - new Date(iso)) / 6e4);
  if (m < 1) return 'току-що'; if (m < 60) return `преди ${m} мин`;
  const h = Math.round(m / 60); if (h < 24) return `преди ${h} ч`;
  const dd = Math.round(h / 24); return dd === 1 ? 'вчера' : `преди ${dd} дни`;
}
function plural(n, one, many) { return `${n} ${n === 1 ? one : many}`; }

/** "мляко 2 л" → {name:"мляко", qty:"2 л"}; "3 хляба" → {name:"хляба", qty:"3"} */
const UNIT = '(?:бр\\.?|броя|кг|гр?|г\\.|л|мл|пакета?|пак\\.?|кутии|кутия|опаковк[аи]|бутилк[аи]|x|х)';
function parseEntry(text) {
  const t = String(text).trim().replace(/\s+/g, ' ');
  let m = t.match(new RegExp(`^(.+?)[\\s,]+(\\d+(?:[.,]\\d+)?\\s*${UNIT}?|[xх]\\s?\\d+)$`, 'i'));
  if (m && m[1].trim()) return { name: m[1].trim(), qty: m[2].replace(/^[xх]\s?/i, '').trim() };
  m = t.match(new RegExp(`^(\\d+(?:[.,]\\d+)?\\s*${UNIT}?)\\s+(.+)$`, 'i'));
  if (m) return { name: m[2].trim(), qty: m[1].trim() };
  return { name: t, qty: '' };
}

// ================= state =================
const cfg = LS.get('vk.cfg', { me: null, sync: null, lastStore: 'lidl', openDone: false });
const saveCfg = () => LS.set('vk.cfg', cfg);
let data = LS.get('vk.data', null) || { stores: DEFAULT_STORES.slice(), items: [] };
let route = location.hash.replace('#', '') || 'home';
let filter = 'all';
let syncState = 'local'; // local | online | offline | error

// ================= backends =================
/** Local-only backend: one device, keeps data in this browser. Syncs between tabs. */
const LocalBackend = {
  name: 'local',
  // the 'storage' event fires in the other tabs once the new data is really saved
  async init(onChange) {
    window.addEventListener('storage', (e) => { if (e.key === 'vk.data' && e.newValue) { data = JSON.parse(e.newValue); onChange(); } });
  },
  async fetchAll() { return data; },
  async put() {},
  async del() {},
};

/** Shared family backend on Supabase. Rows are filtered by the family code (header x-family + RLS). */
const SupaBackend = {
  name: 'supa', client: null, chan: null, family: null, queue: LS.get('vk.queue', []),
  async init(onChange) {
    const { url, key, family } = cfg.sync;
    this.family = family;
    this.client = window.supabase.createClient(url, key, {
      global: { headers: { 'x-family': family } }, auth: { persistSession: false, autoRefreshToken: false },
    });
    this.chan = this.client.channel('vk-' + family.slice(0, 32), { config: { broadcast: { self: false } } })
      .on('broadcast', { event: 'chg' }, () => onChange(true))
      .subscribe();
    window.addEventListener('online', () => this.flush().then(() => onChange(true)));
  },
  toRow(table, r) {
    if (table === 'stores') return { id: r.id, family: this.family, name: r.name, domain: r.domain || null, color: r.color, grp: r.grp, ord: r.ord, hidden: !!r.hidden, updated_at: nowIso() };
    return { id: r.id, family: this.family, name: r.name, qty: r.qty || '', note: r.note || '', store_id: r.store_id, added_by: r.added_by,
      created_at: r.created_at, done: !!r.done, done_by: r.done_by || null, done_at: r.done_at || null, updated_at: nowIso() };
  },
  async fetchAll() {
    await this.flush();
    const [s, i] = await Promise.all([
      this.client.from('stores').select('*').eq('family', this.family),
      this.client.from('items').select('*').eq('family', this.family),
    ]);
    if (s.error || i.error) throw (s.error || i.error);
    let stores = s.data.map((r) => ({ ...r, domain: r.domain || '' }));
    if (!stores.length) { // first run for this family: seed the default stores
      stores = DEFAULT_STORES.slice();
      const r = await this.client.from('stores').upsert(stores.map((x) => this.toRow('stores', x)));
      if (r.error) throw r.error;
    }
    return { stores, items: i.data };
  },
  async run(op) {
    const q = op.kind === 'put'
      ? this.client.from(op.table).upsert(this.toRow(op.table, op.row))
      : this.client.from(op.table).delete().eq('id', op.id).eq('family', this.family);
    const r = await q; if (r.error) throw r.error;
  },
  async flush() {
    while (this.queue.length) {
      try { await this.run(this.queue[0]); this.queue.shift(); LS.set('vk.queue', this.queue); } catch { syncState = 'offline'; return; }
    }
  },
  async send(op) {
    this.queue.push(op); LS.set('vk.queue', this.queue);
    await this.flush();
    if (!this.queue.length) { syncState = 'online'; this.chan && this.chan.send({ type: 'broadcast', event: 'chg', payload: {} }); }
    paintSync();
  },
  put(table, row) { return this.send({ kind: 'put', table, row }); },
  del(table, id) { return this.send({ kind: 'del', table, id }); },
};

let backend = LocalBackend;

function persist() { LS.set('vk.data', data); }

async function refresh() {
  if (backend !== SupaBackend) return render();
  try {
    const fresh = await SupaBackend.fetchAll();
    // keep local optimistic rows still waiting in the queue
    const pending = new Set(SupaBackend.queue.filter((o) => o.kind === 'put').map((o) => o.row.id));
    const keep = (arr, t) => arr.filter((r) => pending.has(r.id) && !fresh[t].some((x) => x.id === r.id));
    data = { stores: fresh.stores.concat(keep(data.stores, 'stores')), items: fresh.items.concat(keep(data.items, 'items')) };
    syncState = SupaBackend.queue.length ? 'offline' : 'online';
  } catch (e) { console.warn(e); syncState = navigator.onLine ? 'error' : 'offline'; }
  persist(); render();
}

// ================= data operations =================
const visibleStores = () => data.stores.filter((s) => !s.hidden).sort((a, b) => (a.ord ?? 99) - (b.ord ?? 99) || a.name.localeCompare(b.name, 'bg'));
const storeById = (id) => data.stores.find((s) => s.id === id);
const openItems = () => data.items.filter((i) => !i.done);
const doneItems = () => data.items.filter((i) => i.done && Date.now() - new Date(i.done_at) < DAY)
  .sort((a, b) => new Date(b.done_at) - new Date(a.done_at));

function upsertLocal(table, row) {
  const arr = data[table]; const i = arr.findIndex((r) => r.id === row.id);
  if (i >= 0) arr[i] = row; else arr.push(row);
  persist(); backend.put(table, row); render();
}
function deleteLocal(table, id) {
  data[table] = data[table].filter((r) => r.id !== id);
  persist(); backend.del(table, id); render();
}
function addItem(text, storeId) {
  let { name, qty } = parseEntry(text);
  if (!name) return;
  name = name[0].toLocaleUpperCase('bg') + name.slice(1);
  upsertLocal('items', { id: uid(), name, qty, note: '', store_id: storeId, added_by: cfg.me, created_at: nowIso(), done: false, done_by: null, done_at: null });
}
function toggleItem(id) {
  const it = data.items.find((i) => i.id === id); if (!it) return;
  const done = !it.done;
  upsertLocal('items', { ...it, done, done_by: done ? cfg.me : null, done_at: done ? nowIso() : null });
}
/** Bought items older than 7 days are removed so the list never grows forever. */
function housekeeping() {
  for (const it of data.items.filter((i) => i.done && Date.now() - new Date(i.done_at) > 7 * DAY)) deleteLocal('items', it.id);
}

// ================= rendering =================
const app = () => $('#app');
function avatar(p, extra = '') { const P = PEOPLE[p]; return P ? `<span class="av ${P.cls} ${extra}">${esc(P.name[0])}</span>` : ''; }
function avatars(size = '') {
  return `<button class="avs" data-act="me" aria-label="Профил и настройки">${['a', 'g', 'k'].map((p) => avatar(p, size + (p === cfg.me ? ' me' : ''))).join('')}</button>`;
}
function logo(st, size = '') {
  if (!st) return `<span class="logo mono ${size}" style="background:#8d939b">?</span>`;
  const mono = `<span class="logo mono ${size}" style="background:${esc(st.color)}">${esc(initials(st.name))}</span>`;
  if (!st.domain) return mono;
  const src = BUNDLED.has(st.domain) ? `logos/${st.domain}.png` : `https://www.google.com/s2/favicons?domain=${encodeURIComponent(st.domain)}&sz=128`;
  return `<span class="logo ${size}" data-mono="${esc(initials(st.name))}" data-color="${esc(st.color)}"><img src="${src}" alt="" loading="lazy" referrerpolicy="no-referrer"></span>`;
}
/* Unknown sites get a 16px globe from the icon service: replace it with the coloured initials. */
function fixLogo(img, failed) {
  const box = img.parentElement; if (!box || !box.dataset.mono) return;
  if (failed || img.naturalWidth <= 16) {
    box.classList.add('mono'); box.style.background = box.dataset.color; box.textContent = box.dataset.mono;
  }
}
document.addEventListener('load', (e) => { if (e.target.tagName === 'IMG') fixLogo(e.target, false); }, true);
document.addEventListener('error', (e) => { if (e.target.tagName === 'IMG') fixLogo(e.target, true); }, true);

const ICON = {
  tasks: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7l2.2 2.2L10 5.5M13 7.5h7M4 15l2.2 2.2L10 13.5M13 15.5h7"/></svg>',
  shop: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 8h14l-1.3 10.2a2 2 0 0 1-2 1.8H8.3a2 2 0 0 1-2-1.8z"/><path d="M9 8V6.5a3 3 0 0 1 6 0V8"/></svg>',
  lock: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.3" stroke-linecap="round"><rect x="5" y="10.5" width="14" height="10" rx="2.6"/><path d="M8.3 10.5V8a3.7 3.7 0 0 1 7.4 0v2.5"/></svg>',
  back: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#121417" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg>',
  plus: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
  chev: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 9l6 6 6-6"/></svg>',
};

function homeView() {
  const now = new Date();
  const open = openItems();
  const counts = {};
  for (const i of open) counts[i.store_id] = (counts[i.store_id] || 0) + 1;
  const top = Object.entries(counts).sort((a, b) => b[1] - a[1])[0];
  const shopLine = !open.length ? 'Списъкът е празен'
    : top && storeById(top[0]) ? `<b>${top[1]} в ${esc(storeById(top[0]).name)}</b>${open.length > top[1] ? ` · ${open.length - top[1]} другаде` : ''}`
    : `${plural(open.length, 'нещо', 'неща')}`;
  const tomorrow = new Date(now.getTime() + DAY);
  return `
  <div class="top">
    <div class="hello"><small>${esc(longDate(now))}</small><h1>${greeting(now)},<br>${esc(PEOPLE[cfg.me]?.name || '')}</h1></div>
    ${avatars()}
  </div>
  <div class="grid">
    <button class="tile glass soon" data-act="soon" data-what="Задачите">
      <span class="ico" style="background:var(--tasks);--sh:rgba(24,182,122,.35)">${ICON.tasks}</span>
      <h3>Задачи</h3><p>Скоро</p>
    </button>
    <button class="tile glass" data-act="go" data-to="shop" id="tile-shop">
      <span class="ico" style="background:var(--shop);--sh:rgba(255,138,31,.38)">${ICON.shop}</span>
      ${open.length ? `<span class="big">${open.length}</span>` : ''}
      <h3>Пазаруване</h3><p>${shopLine}</p>
    </button>
    <button class="tile glass soon" data-act="soon" data-what="Календарът">
      <span class="ico cal-ico"><b>${esc(DAYS[tomorrow.getDay()].slice(0, 3).toUpperCase())}</b><span>${tomorrow.getDate()}</span></span>
      <h3>Календар</h3><p>Скоро</p>
    </button>
    <button class="tile glass soon" data-act="soon" data-what="Бележките">
      <span class="ico" style="background:var(--notes);--sh:rgba(40,50,70,.35)">${ICON.lock}</span>
      <h3>Бележки</h3><p>Скоро · заключени</p>
    </button>
    <div class="tile glass wide">
      <span class="orb"></span>
      <div style="flex:1"><h3>Blue Boy<span class="tag-soon">скоро</span></h3>
      <p>Тук ще пиша напомняния и ще отговарям на въпроси за задачите и пазаруването.</p></div>
    </div>
  </div>
  <p class="foot">${syncLabel()} · Създадено от Asen Dimitrov</p>`;
}

function syncLabel() {
  return { local: 'Само на това устройство', online: '● Синхронизирано', offline: '○ Без връзка — ще се синхронизира', error: '⚠ Грешка при синхронизация' }[syncState];
}
function paintSync() { const f = $('.foot'); if (f) f.textContent = `${syncLabel()} · Създадено от Asen Dimitrov`; }

function shopView() {
  const open = openItems();
  const byStore = new Map();
  for (const i of open) { if (!byStore.has(i.store_id)) byStore.set(i.store_id, []); byStore.get(i.store_id).push(i); }
  const order = visibleStores().map((s) => s.id);
  const ids = [...byStore.keys()].sort((a, b) => (order.indexOf(a) + 1 || 999) - (order.indexOf(b) + 1 || 999));
  if (filter !== 'all' && !byStore.has(filter)) filter = 'all';
  const shown = filter === 'all' ? ids : [filter];
  const done = doneItems();
  const cards = shown.map((sid) => {
    const st = storeById(sid); const list = byStore.get(sid)
      .sort((a, b) => new Date(a.created_at) - new Date(b.created_at));
    return `<section class="card"><div class="store">${logo(st)}<b>${esc(st ? st.name : 'Без магазин')}</b><em>${list.length}</em></div>
      ${list.map((i, n) => (n ? '<div class="sep"></div>' : '') + itemRow(i)).join('')}</section>`;
  }).join('');
  const doneCard = done.length ? `<section class="card">
      <div class="coll"><button data-act="toggle-done" style="display:flex;gap:6px;align-items:center">Купено днес · ${done.length} ${ICON.chev}</button>
      ${cfg.openDone ? '<button class="clr" data-act="clear-done">Изчисти</button>' : ''}</div>
      ${cfg.openDone ? done.map((i, n) => (n ? '<div class="sep"></div>' : '') + itemRow(i)).join('') : ''}</section>` : '';
  const last = storeById(cfg.lastStore) || visibleStores()[0];
  return `
  <div class="hdr"><button class="round-btn" data-act="go" data-to="home" aria-label="Назад">${ICON.back}</button><span class="sp"></span>${avatars('sm')}</div>
  <div class="title"><h1>Пазаруване</h1><small>${open.length ? `${plural(open.length, 'нещо', 'неща')} · ${plural(ids.length, 'магазин', 'магазина')}` : 'Нищо за купуване'}</small></div>
  ${ids.length > 1 ? `<nav class="seg"><button class="${filter === 'all' ? 'on' : ''}" data-act="filter" data-id="all">Всички <em>${open.length}</em></button>
    ${ids.map((sid) => { const st = storeById(sid); return `<button class="${filter === sid ? 'on' : ''}" data-act="filter" data-id="${esc(sid)}">${logo(st, 's18')}${esc(st ? st.name : 'Без магазин')} <em>${byStore.get(sid).length}</em></button>`; }).join('')}</nav>` : ''}
  ${open.length ? cards : `<div class="empty"><b>Всичко е купено</b>Напиши долу какво трябва, например „мляко 2 л“.</div>`}
  ${doneCard}
  <form class="bar" id="add-form" autocomplete="off">
    <input id="add-input" placeholder="Добави…" enterkeyhint="done" aria-label="Какво да купим">
    <button type="button" class="st" data-act="pick-store">${logo(last, 's18')}<span>${esc(last ? last.name : 'Магазин')}</span></button>
    <button class="go" type="submit" aria-label="Добави">${ICON.plus}</button>
  </form>`;
}

function itemRow(i) {
  const by = PEOPLE[i.added_by];
  const sub = [i.note, i.done ? `${PEOPLE[i.done_by]?.name || ''} · ${ago(i.done_at)}` : (by && i.added_by !== cfg.me ? `${by.name} · ${ago(i.created_at)}` : '')].filter(Boolean).join(' · ');
  return `<div class="it ${i.done ? 'done' : ''}">
    <button class="box ${i.done ? 'ck' : ''}" data-act="check" data-id="${esc(i.id)}" aria-label="${i.done ? 'Върни' : 'Купено'}: ${esc(i.name)}"></button>
    <button class="nm" data-act="edit" data-id="${esc(i.id)}" style="text-align:left"><span>${esc(i.name)}</span>${sub ? `<small>${esc(sub)}</small>` : ''}</button>
    ${i.qty ? `<span class="qty">${esc(i.qty)}</span>` : ''}
    ${avatar(i.added_by, 'xs')}
  </div>`;
}

function render() {
  if (!cfg.me) { app().innerHTML = ''; if (!$('.sheet')) whoSheet(true); return; }
  $('#wall').dataset.v = route === 'shop' ? 'shop' : 'home';
  const keepFocus = document.activeElement && document.activeElement.id === 'add-input';
  const draft = $('#add-input') ? $('#add-input').value : '';
  app().innerHTML = route === 'shop' ? shopView() : homeView();
  if (route === 'shop') { const inp = $('#add-input'); inp.value = draft; if (keepFocus) inp.focus(); }
}

// ================= sheets =================
function openSheet(html, onMount) {
  closeSheet();
  $('#sheet-root').innerHTML = `<div class="scrim" data-act="close-sheet"></div><div class="sheet" role="dialog" aria-modal="true"><div class="grab"></div>${html}</div>`;
  onMount && onMount($('.sheet'));
}
function closeSheet() { $('#sheet-root').innerHTML = ''; }

function storeSheet(mode, current, onPick) {
  const draw = (q = '') => {
    const ql = q.trim().toLowerCase();
    const st = visibleStores().filter((s) => !ql || s.name.toLowerCase().includes(ql));
    return Object.entries(GROUPS).map(([g, label]) => {
      const list = st.filter((s) => (s.grp || 'other') === g);
      if (!list.length) return '';
      return `<div class="grp">${esc(label)}</div><div class="sg">${list.map((s) => `
        <button class="sti ${s.id === current ? 'on' : ''}" data-pick="${esc(s.id)}">${logo(s, 's46')}<span>${esc(s.name)}</span></button>`).join('')}</div>`;
    }).join('') || `<p class="note">Няма такъв магазин. Добави го с „+ Нов магазин“.</p>`;
  };
  openSheet(`<div class="sh-h"><b>Магазин</b><button class="pill" data-new>+ Нов магазин</button></div>
    <input class="srch" placeholder="Търси магазин…" aria-label="Търси магазин"><div class="list">${draw()}</div>
    <p class="note" style="margin-top:18px">Задръж магазин, за да го промениш или махнеш.</p>`, (sh) => {
    const list = $('.list', sh);
    $('.srch', sh).addEventListener('input', (e) => { list.innerHTML = draw(e.target.value); });
    sh.addEventListener('click', (e) => {
      const p = e.target.closest('[data-pick]'); if (p) { onPick(p.dataset.pick); closeSheet(); }
      if (e.target.closest('[data-new]')) newStoreSheet(null, (id) => onPick(id));
    });
    let timer;
    sh.addEventListener('pointerdown', (e) => {
      const p = e.target.closest('[data-pick]'); if (!p) return;
      timer = setTimeout(() => { timer = null; newStoreSheet(storeById(p.dataset.pick), onPick); }, 550);
    });
    sh.addEventListener('pointerup', () => clearTimeout(timer));
    sh.addEventListener('pointerleave', () => clearTimeout(timer));
    sh.addEventListener('contextmenu', (e) => { if (e.target.closest('[data-pick]')) e.preventDefault(); });
  });
}

function newStoreSheet(st, onDone) {
  const s = st || { id: uid(), name: '', domain: '', color: COLORS[0], grp: 'food', ord: 100 };
  let color = s.color;
  openSheet(`<div class="sh-h"><b>${st ? 'Магазин' : 'Нов магазин'}</b></div>
    <div class="fld"><label for="sn">Име</label><input id="sn" value="${esc(s.name)}" placeholder="напр. Пазара, Зоомагазин" maxlength="40"></div>
    <div class="fld"><label for="sd">Сайт (по желание)</label><input id="sd" value="${esc(s.domain)}" placeholder="напр. zoomagazin.bg" inputmode="url" autocapitalize="off">
      <div class="hint">Ако има сайт, логото се взема оттам. Иначе — цветна плочка с инициали.</div></div>
    <div class="fld"><label for="sg">Вид</label><select id="sg">${Object.entries(GROUPS).map(([g, l]) => `<option value="${g}" ${s.grp === g ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></div>
    <div class="fld"><label>Цвят</label><div class="colors">${COLORS.map((c) => `<button type="button" data-c="${c}" class="${c === color ? 'on' : ''}" style="background:${c}" aria-label="цвят"></button>`).join('')}</div></div>
    <div class="row">${st ? '<button class="pill danger" data-del>Махни</button>' : '<button class="pill light" data-cancel>Отказ</button>'}<button class="pill" data-save>Запази</button></div>`, (sh) => {
    $('#sn', sh).focus();
    sh.addEventListener('click', (e) => {
      const c = e.target.closest('[data-c]');
      if (c) { color = c.dataset.c; sh.querySelectorAll('[data-c]').forEach((b) => b.classList.toggle('on', b === c)); }
      if (e.target.closest('[data-cancel]')) closeSheet();
      if (e.target.closest('[data-del]')) { upsertLocal('stores', { ...s, hidden: true }); closeSheet(); toast(`${s.name} е махнат от списъка`); }
      if (e.target.closest('[data-save]')) {
        const name = $('#sn', sh).value.trim();
        if (!name) { $('#sn', sh).focus(); return; }
        const domain = $('#sd', sh).value.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/^www\./, '').replace(/\/.*$/, '');
        const row = { ...s, name, domain, color, grp: $('#sg', sh).value, hidden: false };
        upsertLocal('stores', row); closeSheet(); onDone && onDone(row.id);
      }
    });
  });
}

function itemSheet(it) {
  let storeId = it.store_id;
  const st = () => storeById(storeId);
  openSheet(`<div class="sh-h"><b>Промени</b></div>
    <div class="fld"><label for="in">Какво</label><input id="in" value="${esc(it.name)}" maxlength="80"></div>
    <div class="fld"><label for="iq">Количество</label><input id="iq" value="${esc(it.qty)}" placeholder="напр. 2 л, 10 бр" maxlength="20"></div>
    <div class="fld"><label for="io">Бележка</label><input id="io" value="${esc(it.note)}" placeholder="напр. голямата торба" maxlength="80"></div>
    <div class="fld"><label>Магазин</label><button class="pill light" data-store style="display:flex;gap:8px;align-items:center">${logo(st(), 's18')}<span>${esc(st() ? st().name : 'Избери')}</span></button></div>
    <p class="note">Добавено от ${esc(PEOPLE[it.added_by]?.name || '—')} · ${esc(ago(it.created_at))}</p>
    <div class="row"><button class="pill danger" data-del>Изтрий</button><button class="pill" data-save>Запази</button></div>`, (sh) => {
    sh.addEventListener('click', (e) => {
      if (e.target.closest('[data-store]')) {
        const vals = { name: $('#in', sh).value, qty: $('#iq', sh).value, note: $('#io', sh).value };
        storeSheet('select', storeId, (id) => { itemSheet({ ...it, ...vals, store_id: id }); });
      }
      if (e.target.closest('[data-del]')) {
        const copy = { ...data.items.find((x) => x.id === it.id) };
        deleteLocal('items', it.id); closeSheet();
        toast(`„${it.name}“ е изтрито`, 'Върни', () => upsertLocal('items', copy));
      }
      if (e.target.closest('[data-save]')) {
        const name = $('#in', sh).value.trim(); if (!name) return;
        const orig = data.items.find((x) => x.id === it.id) || it;
        upsertLocal('items', { ...orig, name, qty: $('#iq', sh).value.trim(), note: $('#io', sh).value.trim(), store_id: storeId || it.store_id });
        closeSheet();
      }
    });
  });
}

function whoSheet(first) {
  let me = cfg.me;
  const s = cfg.sync;
  openSheet(`<div class="sh-h"><b>${first ? 'Здравей! Кой си ти?' : 'Профил'}</b></div>
    <div class="who">${['a', 'g', 'k'].map((p) => `<button data-p="${p}" class="${p === me ? 'on' : ''}">${avatar(p)}${esc(PEOPLE[p].name)}</button>`).join('')}</div>
    ${first ? '' : `<div class="grp" style="margin-top:22px">Синхронизация</div>
      <p class="note">${s ? `Свързано със семейството. ${esc(syncLabel())}` : 'Сега данните са само на това устройство.'}</p>
      <div class="row" style="margin-top:10px">${s ? '<button class="pill light" data-invite>Покани семейството</button>' : '<button class="pill light" data-connect>Свържи</button>'}</div>`}
    <div class="row"><button class="pill" data-ok ${me ? '' : 'disabled style="opacity:.4"'}>Готово</button></div>`, (sh) => {
    sh.addEventListener('click', async (e) => {
      const p = e.target.closest('[data-p]');
      if (p) { me = p.dataset.p; sh.querySelectorAll('[data-p]').forEach((b) => b.classList.toggle('on', b === p)); const ok = $('[data-ok]', sh); ok.disabled = false; ok.style.opacity = 1; }
      if (e.target.closest('[data-ok]') && me) { cfg.me = me; saveCfg(); closeSheet(); render(); }
      if (e.target.closest('[data-connect]')) connectSheet();
      if (e.target.closest('[data-invite]')) {
        const payload = cfg.sync.url === PROJECT.url && cfg.sync.key === PROJECT.key ? { family: cfg.sync.family } : cfg.sync;
        const link = `${location.origin}${location.pathname}#join=${btoa(unescape(encodeURIComponent(JSON.stringify(payload))))}`;
        try { await navigator.clipboard.writeText(link); toast('Линкът е копиран. Прати го на Галя и Крисия.'); }
        catch { prompt('Копирай този линк и го прати:', link); }
      }
    });
  });
}

function connectSheet() {
  const adv = !PROJECT.url;
  openSheet(`<div class="sh-h"><b>Свържи семейството</b></div>
    <p class="note">Прави се веднъж, на един телефон. После с „Покани семейството“ пращаш линк на Галя и Крисия и те се свързват с едно докосване.</p>
    <div class="fld"><label for="cf">Семеен код</label><input id="cf" autocapitalize="off" value="${esc(randomCode())}">
      <div class="hint">Създаден е автоматично. Пази го като парола — с него се влиза в общите данни.</div></div>
    <details ${adv ? 'open' : ''} style="margin-top:12px"><summary class="note" style="cursor:pointer">Друг сървър (за напреднали)</summary>
      <div class="fld"><label for="cu">Supabase URL</label><input id="cu" value="${esc(PROJECT.url)}" autocapitalize="off" inputmode="url"></div>
      <div class="fld"><label for="ck">Публичен ключ</label><input id="ck" value="${esc(PROJECT.key)}" autocapitalize="off"></div>
    </details>
    <div class="row"><button class="pill light" data-cancel>Отказ</button><button class="pill" data-go>Свържи</button></div>`, (sh) => {
    sh.addEventListener('click', async (e) => {
      if (e.target.closest('[data-cancel]')) closeSheet();
      if (e.target.closest('[data-go]')) {
        const sync = { url: $('#cu', sh).value.trim().replace(/\/$/, ''), key: $('#ck', sh).value.trim(), family: $('#cf', sh).value.trim() };
        if (!/^https:\/\/.+/.test(sync.url) || sync.key.length < 20 || sync.family.length < 20) { toast('Провери полетата (кодът е поне 20 знака)'); return; }
        await connect(sync, true);
      }
    });
  });
}

function randomCode() {
  const a = new Uint8Array(18); crypto.getRandomValues(a);
  return Array.from(a, (b) => 'abcdefghjkmnpqrstuvwxyz23456789'[b % 31]).join('');
}

/** Switch to the shared backend. Local items are carried over the first time. */
async function connect(sync, migrate) {
  if (!window.supabase) { toast('Няма връзка с интернет'); return false; }
  const prevItems = migrate ? data.items.slice() : [];
  cfg.sync = sync; saveCfg();
  backend = SupaBackend;
  try {
    await SupaBackend.init(() => refresh());
    await refresh();
    if (syncState === 'error') throw new Error('sync');
    for (const it of prevItems) if (!data.items.some((x) => x.id === it.id)) upsertLocal('items', it);
    closeSheet(); toast('Свързано ✓'); return true;
  } catch (e) {
    console.warn(e); cfg.sync = null; saveCfg(); backend = LocalBackend; syncState = 'local';
    toast('Неуспешно свързване — провери адреса, ключа и таблиците'); return false;
  }
}

let toastTimer;
function toast(msg, actLabel, act) {
  const t = $('#toast');
  t.innerHTML = `<span>${esc(msg)}</span>${actLabel ? `<button>${esc(actLabel)}</button>` : ''}`;
  if (act) t.querySelector('button').onclick = () => { act(); t.classList.remove('show'); };
  t.classList.add('show'); clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), actLabel ? 5000 : 2600);
}

// ================= events =================
document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-act]'); if (!el) return;
  const act = el.dataset.act;
  if (act === 'go') { location.hash = el.dataset.to; }
  else if (act === 'soon') toast(`${el.dataset.what} идват в следващата версия`);
  else if (act === 'me') whoSheet(false);
  else if (act === 'filter') { filter = el.dataset.id; render(); }
  else if (act === 'check') toggleItem(el.dataset.id);
  else if (act === 'edit') { const it = data.items.find((i) => i.id === el.dataset.id); it && itemSheet(it); }
  else if (act === 'toggle-done') { cfg.openDone = !cfg.openDone; saveCfg(); render(); }
  else if (act === 'clear-done') { for (const i of doneItems()) deleteLocal('items', i.id); }
  else if (act === 'pick-store') storeSheet('select', cfg.lastStore, (id) => { cfg.lastStore = id; saveCfg(); render(); $('#add-input') && $('#add-input').focus(); });
  else if (act === 'close-sheet') closeSheet();
});
document.addEventListener('submit', (e) => {
  if (e.target.id !== 'add-form') return;
  e.preventDefault();
  const inp = $('#add-input'); const v = inp.value.trim(); if (!v) return;
  const store = filter !== 'all' ? filter : cfg.lastStore;
  inp.value = '';
  addItem(v, storeById(store) ? store : visibleStores()[0]?.id);
  inp.focus();
});
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeSheet(); });
window.addEventListener('hashchange', () => {
  const h = location.hash.replace('#', '');
  if (h.startsWith('join=')) return join(h.slice(5));
  route = h || 'home'; closeSheet(); render(); window.scrollTo(0, 0);
});
document.addEventListener('visibilitychange', () => { if (!document.hidden && backend === SupaBackend) refresh(); });
setInterval(() => { if (!document.hidden && route === 'home') render(); }, 60_000);

async function join(code) {
  try {
    const sync = { url: PROJECT.url, key: PROJECT.key, ...JSON.parse(decodeURIComponent(escape(atob(code)))) };
    history.replaceState(null, '', location.pathname + '#home'); route = 'home';
    if (await connect(sync, false) && !cfg.me) whoSheet(true);
  } catch { toast('Линкът за покана не е валиден'); }
}

// ================= start =================
async function start() {
  if (route.startsWith('join=')) { render(); return join(route.slice(5)); }
  if (cfg.sync && window.supabase) {
    backend = SupaBackend;
    try { await SupaBackend.init(() => refresh()); } catch (e) { console.warn(e); }
    render(); await refresh();
  } else { await LocalBackend.init(() => render()); render(); }
  housekeeping();
}
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
window.__vk = { parseEntry, get data() { return data; }, cfg }; // for tests
start();
})();

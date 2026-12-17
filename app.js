/* Вкъщи — семейна платформа: пазаруване, задачи, календар, бележки, известия, AI агенти.  Създадено от Asen Dimitrov. */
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
// Count form after a number ("3 хляба") → dictionary form ("хляб"). Only common masculine products, so "2 яйца" stays.
const COUNT_FORM = ['хляб', 'домат', 'лимон', 'портокал', 'банан', 'ананас', 'пъпеш', 'грейпфрут', 'мандарин', 'плик', 'пакет', 'буркан',
  'шоколад', 'сок', 'йогурт', 'кроасан', 'кренвирш', 'хамбургер', 'сладолед', 'кекс', 'бонбон', 'чипс', 'сапун', 'шампоан', 'балсам',
  'дезодорант', 'крем', 'гел', 'лук', 'чесън', 'картоф', 'морков', 'краставичен', 'патладжан', 'пипер', 'кашкавал', 'хайвер', 'пастет',
  'кетчуп', 'майонез', 'бургер', 'батон', 'диск', 'филтър', 'кабел'];
function singular(name, qty) {
  if (!/^\d+$/.test(String(qty).trim()) || +qty < 2) return name;
  const m = name.match(/^([^\s]+?)(а|я)(\b.*)?$/i);
  if (!m) return name;
  const stem = m[1].toLowerCase();
  return COUNT_FORM.includes(stem) || COUNT_FORM.includes(stem.replace(/ь$/, 'й')) ? m[1] + (m[3] || '') : name;
}
function parseEntry(text) {
  const t = String(text).trim().replace(/\s+/g, ' ');
  let m = t.match(new RegExp(`^(.+?)[\\s,]+(\\d+(?:[.,]\\d+)?\\s*${UNIT}?|[xх]\\s?\\d+)$`, 'i'));
  if (m && m[1].trim()) { const qty = m[2].replace(/^[xх]\s?/i, '').trim(); return { name: singular(m[1].trim(), qty), qty }; }
  m = t.match(new RegExp(`^(\\d+(?:[.,]\\d+)?\\s*${UNIT}?)\\s+(.+)$`, 'i'));
  if (m) return { name: singular(m[2].trim(), m[1].trim()), qty: m[1].trim() };
  return { name: t, qty: '' };
}

// ================= state =================
const cfg = LS.get('vk.cfg', { me: null, sync: null, lastStore: 'lidl', openDone: false });
const saveCfg = () => LS.set('vk.cfg', cfg);
let data = LS.get('vk.data', null) || { stores: DEFAULT_STORES.slice(), items: [], tasks: [], events: [], notes: [] };
if (!data.tasks) data.tasks = [];
if (!data.events) data.events = [];
if (!data.notes) data.notes = [];
let taskFilter = 'all';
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
    if (table === 'tasks') return { id: r.id, family: this.family, title: r.title, assignee: r.assignee, created_by: r.created_by, created_at: r.created_at,
      due_date: r.due_date || null, due_time: r.due_time || null, remind: !!r.remind, repeat: r.repeat || 'none', next_id: r.next_id || null,
      done: !!r.done, done_by: r.done_by || null, done_at: r.done_at || null, updated_at: nowIso() };
    if (table === 'notes') return { id: r.id, family: this.family, title: r.title || '', body: r.body || '', color: r.color || 'yellow', pinned: !!r.pinned,
      created_by: r.created_by, created_at: r.created_at, updated_by: r.updated_by || r.created_by, updated_at: nowIso() };
    if (table === 'events') return { id: r.id, family: this.family, title: r.title, person: r.person, date: r.date, all_day: !!r.all_day,
      start_time: r.start_time || null, end_time: r.end_time || null, remind_min: r.remind_min ?? null, repeat: r.repeat || 'none',
      created_by: r.created_by, created_at: r.created_at, updated_at: nowIso() };
    return { id: r.id, family: this.family, name: r.name, qty: r.qty || '', note: r.note || '', store_id: r.store_id, added_by: r.added_by,
      created_at: r.created_at, done: !!r.done, done_by: r.done_by || null, done_at: r.done_at || null, updated_at: nowIso() };
  },
  async fetchAll() {
    await this.flush();
    const [s, i, t, ev, nt] = await Promise.all([
      this.client.from('stores').select('*').eq('family', this.family),
      this.client.from('items').select('*').eq('family', this.family),
      this.client.from('tasks').select('*').eq('family', this.family),
      this.client.from('events').select('*').eq('family', this.family),
      this.client.from('notes').select('*').eq('family', this.family),
    ]);
    if (s.error || i.error) throw (s.error || i.error);
    const tasks = t.error ? (console.warn('tasks', t.error), data.tasks) : t.data.map((r) => ({ ...r, due_time: r.due_time ? String(r.due_time).slice(0, 5) : null }));
    const hm = (x) => (x ? String(x).slice(0, 5) : null);
    const events = ev.error ? (console.warn('events', ev.error), data.events) : ev.data.map((r) => ({ ...r, start_time: hm(r.start_time), end_time: hm(r.end_time) }));
    const notes = nt.error ? (console.warn('notes', nt.error), data.notes) : nt.data;
    let stores = s.data.map((r) => ({ ...r, domain: r.domain || '' }));
    if (!stores.length) { // first run for this family: seed the default stores
      stores = DEFAULT_STORES.slice(); this.seeded = true;
      const r = await this.client.from('stores').upsert(stores.map((x) => this.toRow('stores', x)));
      if (r.error) throw r.error;
    }
    return { stores, items: i.data, tasks, events, notes };
  },
  async run(op) {
    const q = op.kind === 'put'
      ? this.client.from(op.table).upsert(this.toRow(op.table, op.row))
      : this.client.from(op.table).delete().eq('id', op.id).eq('family', this.family);
    const r = await q; if (r.error) throw r.error;
  },
  async flush() {
    while (this.queue.length) {
      try { await this.run(this.queue[0]); this.queue.shift(); LS.set('vk.queue', this.queue); }
      catch (e) {
        // the server refused this change for good (e.g. invalid data): drop it so the rest can sync
        if (e && e.code && navigator.onLine) { console.warn('dropped', this.queue[0], e); this.queue.shift(); LS.set('vk.queue', this.queue); continue; }
        syncState = 'offline'; return;
      }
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
    data = { stores: fresh.stores.concat(keep(data.stores, 'stores')), items: fresh.items.concat(keep(data.items, 'items')),
      tasks: fresh.tasks.concat(keep(data.tasks, 'tasks')), events: fresh.events.concat(keep(data.events, 'events')), notes: fresh.notes.concat(keep(data.notes, 'notes')) };
    syncState = SupaBackend.queue.length ? 'offline' : 'online';
  } catch (e) { console.warn(e); syncState = navigator.onLine ? 'error' : 'offline'; }
  persist(); if (lastAgentAction()) agentInfoAt = Math.min(agentInfoAt, Date.now() - 55e3); render();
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
  if (done) toast(`Купено: ${it.name}`, 'Върни', () => toggleItem(id));
}
/** Bought items older than 7 days are removed so the list never grows forever. */
function housekeeping() {
  for (const it of data.items.filter((i) => i.done && Date.now() - new Date(i.done_at) > 7 * DAY)) deleteLocal('items', it.id);
  for (const t of data.tasks.filter((x) => x.done && Date.now() - new Date(x.done_at) > 30 * DAY)) deleteLocal('tasks', t.id);
  const yearAgo = ymd(new Date(Date.now() - 365 * DAY));
  for (const e of data.events.filter((x) => (x.repeat || 'none') === 'none' && x.date < yearAgo)) deleteLocal('events', e.id);
}


// ================= tasks =================
const pad2 = (n) => String(n).padStart(2, '0');
const ymd = (d) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
const hhmm = (d) => `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
const parseYmd = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const addDays = (s, n) => { const d = parseYmd(s); d.setDate(d.getDate() + n); return ymd(d); };
function addMonth(s) {
  const d = parseYmd(s); const day = d.getDate(); d.setDate(1); d.setMonth(d.getMonth() + 1);
  d.setDate(Math.min(day, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate())); return ymd(d);
}
const nextDue = (s, rep) => (rep === 'daily' ? addDays(s, 1) : rep === 'weekly' ? addDays(s, 7) : addMonth(s));
const endOfWeek = (now) => { const d = new Date(now); d.setDate(d.getDate() + ((7 - d.getDay()) % 7)); return ymd(d); };
const REPEAT = { none: 'Не', daily: 'Всеки ден', weekly: 'Всяка седмица', monthly: 'Всеки месец' };
const REPEAT_SHORT = { daily: 'всеки ден', weekly: 'всяка седмица', monthly: 'всеки месец' };
const WHO = { a: 'Асен', g: 'Галя', k: 'Крисия', all: 'Всички' };
const DSHORT = ['нд', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'];
const MSHORT = ['яну', 'фев', 'мар', 'апр', 'май', 'юни', 'юли', 'авг', 'сеп', 'окт', 'ное', 'дек'];
const mentionKey = (n) => ({ 'асен': 'a', 'галя': 'g', 'крисия': 'k', 'всички': 'all' }[n.toLowerCase()]);
/** "@Крисия подреди си стаята" → 'k' (first mention wins). */
function detectAssignee(title) { const m = String(title).match(/@(асен|галя|крисия|всички)/i); return m ? mentionKey(m[1]) : null; }
function titleHtml(t) {
  return esc(t).replace(/@(асен|галя|крисия|всички)/gi, (all, n) => `<span class="mention m-${mentionKey(n)}">${all}</span>`);
}
/** late | today | later | nodate | done */
function taskState(t, now = new Date()) {
  if (t.done) return 'done';
  if (!t.due_date) return 'nodate';
  const today = ymd(now);
  if (t.due_date < today) return 'late';
  if (t.due_date === today) return t.due_time && t.due_time < hhmm(now) ? 'late' : 'today';
  return 'later';
}
function dueLabel(t, now = new Date()) {
  if (!t.due_date) return '';
  const diff = Math.round((parseYmd(t.due_date) - parseYmd(ymd(now))) / DAY);
  const d = parseYmd(t.due_date);
  let s = diff === 0 ? '' : diff === 1 ? 'утре' : diff === -1 ? 'вчера' : diff < -1 && diff > -7 ? `преди ${-diff} дни`
    : `${DSHORT[d.getDay()]}, ${d.getDate()} ${MSHORT[d.getMonth()]}`;
  if (t.due_time) s = diff === 0 ? `до ${t.due_time}` : `${s} ${t.due_time}`;
  return s || 'днес';
}
const forPerson = (t, p) => p === 'all' || t.assignee === p || t.assignee === 'all';
const openTasks = () => data.tasks.filter((t) => !t.done);

/** Tick or untick. Ticking a repeating task creates the next one; unticking removes it again. */
function toggleTask(id, quiet) {
  const t = data.tasks.find((x) => x.id === id); if (!t) return;
  if (!t.done) {
    let next_id = null;
    if (t.repeat && t.repeat !== 'none') {
      const today = ymd(new Date());
      let nd = nextDue(t.due_date || today, t.repeat);
      for (let g = 0; nd < today && g < 500; g++) nd = nextDue(nd, t.repeat);
      next_id = uid();
      upsertLocal('tasks', { ...t, id: next_id, due_date: nd, done: false, done_by: null, done_at: null, next_id: null, created_at: nowIso() });
    }
    upsertLocal('tasks', { ...t, done: true, done_by: cfg.me, done_at: nowIso(), next_id });
  } else {
    const nx = t.next_id && data.tasks.find((x) => x.id === t.next_id && !x.done);
    if (nx) deleteLocal('tasks', nx.id);
    upsertLocal('tasks', { ...t, done: false, done_by: null, done_at: null, next_id: null });
  }
  if (!quiet) { const t2 = data.tasks.find((x) => x.id === id); if (t2 && t2.done) toast(`Свършено: ${t2.title.replace(/@(асен|галя|крисия|всички)\s*/gi, '')}`, 'Върни', () => toggleTask(id, true)); }
}

// ================= calendar =================
const K = window.VKCal;
const REPEAT_EV = { none: 'Не', daily: 'Всеки ден', weekly: 'Всяка седмица', monthly: 'Всеки месец', yearly: 'Всяка година' };
const REPEAT_EV_SHORT = { daily: 'всеки ден', weekly: 'всяка седмица', monthly: 'всеки месец', yearly: 'всяка година' };
const REMIND = [[null, 'Не'], [15, '15 мин'], [60, '1 час'], [1440, '1 ден']];
const PCOLOR = { a: 'var(--asen)', g: 'var(--galya)', k: 'var(--krisia)', all: 'linear-gradient(var(--asen),var(--galya),var(--krisia))' };
let calSel = ymd(new Date()), calMode = 'list', calMonth = calSel.slice(0, 7), calFilter = 'all';
const evFor = (e, p) => p === 'all' || e.person === p || e.person === 'all';
const weekStart = (s) => { const d = K.parseYmd(s); return addDays(s, -((d.getDay() + 6) % 7)); };
const remindLabel = (m) => (m == null ? '' : m >= 1440 ? '1 ден преди' : m >= 60 ? '1 час преди' : `${m} мин преди`);
/** Всичко за един ден: празник, събития (с повторенията) и задачите с този срок. */
function dayItems(d, who = calFilter) {
  const evs = data.events.filter((e) => evFor(e, who) && K.occursOn(e, d))
    .sort((a, b) => (a.all_day ? '' : a.start_time || '99').localeCompare(b.all_day ? '' : b.start_time || '99'));
  const tasks = data.tasks.filter((t) => t.due_date === d && forPerson(t, who));
  return { holiday: K.holidayOn(d), evs, tasks };
}
function dayDots(d) {
  const { evs, tasks } = dayItems(d);
  const ps = [...new Set(evs.map((e) => e.person).concat(tasks.filter((t) => !t.done).map((t) => t.assignee)))]
    .flatMap((p) => (p === 'all' ? ['a', 'g', 'k'] : [p]));
  return `<span class="dots">${[...new Set(ps)].slice(0, 3).map((p) => `<i style="background:${PCOLOR[p]}"></i>`).join('')}</span>`;
}
function dayTitle(d) {
  const today = ymd(new Date()), dt = K.parseYmd(d), diff = K.dayDiff(today, d);
  const name = `${DAYS[dt.getDay()].toUpperCase()} ${dt.getDate()}${dt.getFullYear() !== new Date().getFullYear() || diff > 6 || diff < 0 ? ' ' + MONTHS[dt.getMonth()].toUpperCase() : ''}`;
  return diff === 0 ? `ДНЕС · ${name}` : diff === 1 ? `УТРЕ · ${name}` : name;
}
function evRow(e) {
  const bot = e.created_by && !PEOPLE[e.created_by];
  const sub = [['', WHO[e.person]], ['bot', bot ? e.created_by : ''], ['repeat', e.repeat && e.repeat !== 'none' ? REPEAT_EV_SHORT[e.repeat] : ''], ['bell', e.remind_min != null && cfg.sync ? remindLabel(e.remind_min) : '']]
    .filter((x) => x[1]).map(([ic, x]) => `<span>${ic ? si(ic, 12) : ''}${esc(x)}</span>`).join('');
  if (e.all_day) {
    return `<button class="allday" data-act="eedit" data-id="${esc(e.id)}"><i class="adot" style="background:${PCOLOR[e.person]}"></i><b>${esc(e.title)}</b><small>${sub}</small></button>`;
  }
  return `<button class="ev" data-act="eedit" data-id="${esc(e.id)}"><span class="tm">${esc(e.start_time || '')}${e.end_time ? `<small>до ${esc(e.end_time)}</small>` : ''}</span>
    <span class="bar2" style="background:${PCOLOR[e.person]}"></span><span class="bd"><span class="t">${esc(e.title)}</span><span class="s">${sub}</span></span></button>`;
}
function taskEvRow(t) {
  const late = taskState(t, new Date()) === 'late';
  return `<div class="ev tke ${late ? 'late' : ''}"><span class="tm">${esc(t.due_time || '')}${late ? '<small>закъсняла</small>' : ''}</span>
    <button class="box ${t.done ? 'ck' : ''}" data-act="tcheck" data-id="${esc(t.id)}" aria-label="${t.done ? 'Върни' : 'Свършено'}: ${esc(t.title)}"></button>
    <button class="bd" data-act="tedit" data-id="${esc(t.id)}"><span class="t ${t.done ? 'strike' : ''}">${titleHtml(t.title)}</span><span class="s"><span class="tkb">ЗАДАЧА</span><span>${esc(WHO[t.assignee] || '')}</span></span></button></div>`;
}
function dayCard(d, showEmpty) {
  const { holiday, evs, tasks } = dayItems(d);
  if (!holiday && !evs.length && !tasks.length && !showEmpty) return '';
  const all = evs.filter((e) => e.all_day).map(evRow);
  const timed = evs.filter((e) => !e.all_day).map((e) => ({ k: e.start_time || '99', h: evRow(e) }))
    .concat(tasks.map((t) => ({ k: t.due_time || '98', h: taskEvRow(t) }))).sort((a, b) => a.k.localeCompare(b.k)).map((x) => x.h);
  const body = (holiday ? [`<div class="allday hol"><b>${esc(holiday)}</b><small><span>${/^Почивен/.test(holiday) ? 'почивен ден' : 'официален празник'}</span></small></div>`] : []).concat(all)
    .concat(timed.map((h, i) => (i ? '<div class="sep"></div>' : '') + h));
  return `<div class="lbl" id="d-${d}">${dayTitle(d)}</div><section class="card cal-day">${body.length ? body.join('') : '<p class="nothing">Нищо планирано</p>'}</section>`;
}
function calView() {
  const today = ymd(new Date());
  const filters = [['all', 'Всички'], [cfg.me, 'Моите'], ...['a', 'g', 'k'].filter((p) => p !== cfg.me).map((p) => [p, WHO[p]])];
  const seg = `<nav class="seg">${filters.map(([k, l]) => `<button class="${calFilter === k ? 'on' : ''}" data-act="cfilter" data-id="${k}">${k !== 'all' ? `<i class="dotp" style="background:${PCOLOR[k]}"></i>` : ''}${esc(l)}</button>`).join('')}</nav>`;
  const inView = calMode === 'list' ? weekStart(today) === weekStart(calSel) : calMonth === today.slice(0, 7);
  const hdr = `<div class="hdr"><button class="round-btn" data-act="go" data-to="home" aria-label="Назад">${ICON.back}</button><span class="sp"></span>
    ${inView ? '' : '<button class="today-pill" data-act="ctoday">Днес</button>'}
    <div class="vswitch" role="group" aria-label="Изглед"><button class="${calMode === 'list' ? 'on' : ''}" data-act="${calMode === 'list' ? '' : 'cmode'}">Седмица</button><button class="${calMode === 'month' ? 'on' : ''}" data-act="${calMode === 'month' ? '' : 'cmode'}">Месец</button></div>${avatars('sm')}</div>`;
  const fab = `<button class="fab cal" data-act="new-event" aria-label="Ново събитие">${ICON.plus}</button>`;
  if (calMode === 'month') {
    const [y, m] = calMonth.split('-').map(Number);
    const first = `${calMonth}-01`, start = weekStart(first);
    let cells = ['пн', 'вт', 'ср', 'чт', 'пт', 'сб', 'нд'].map((d) => `<span class="h">${d}</span>`).join('');
    for (let i = 0; i < 42; i++) {
      const d = addDays(start, i);
      if (i >= 35 && d.slice(0, 7) !== calMonth) break;
      const wd = K.parseYmd(d).getDay();
      const cls = ['d', d.slice(0, 7) !== calMonth ? 'o' : '', d === today ? 'today' : '', d === calSel ? 'sel' : '', K.holidayOn(d) ? 'we hol' : (wd === 0 || wd === 6) ? 'we' : ''].join(' ');
      cells += `<button class="${cls}" data-act="cday" data-d="${d}"><b>${+d.slice(8)}</b>${dayDots(d)}</button>`;
    }
    const hols = Object.entries(K.holidays(y)).filter(([d]) => d.startsWith(calMonth)).length;
    return `${hdr}
    <div class="title cal-t"><div><h1>${MONTHS[m - 1][0].toUpperCase() + MONTHS[m - 1].slice(1)}</h1><small>${y}${hols ? ` · ${plural(hols, 'почивен ден', 'почивни дни')}` : ''}</small></div>
      <span class="nav2"><button class="round-btn" data-act="cmonth" data-n="-1" aria-label="Предишен месец">‹</button><button class="round-btn" data-act="cmonth" data-n="1" aria-label="Следващ месец">›</button></span></div>
    ${seg}<section class="card"><div class="mon">${cells}</div></section>${dayCard(calSel, true)}${fab}`;
  }
  const ws = weekStart(calSel);
  const strip = Array.from({ length: 7 }, (_, i) => addDays(ws, i)).map((d) =>
    `<button class="wd ${d === today ? 'today' : ''} ${d === calSel && d !== today ? 'sel' : ''}" data-act="cday" data-d="${d}"><small>${DSHORT[K.parseYmd(d).getDay()]}</small><b>${+d.slice(8)}</b>${dayDots(d)}</button>`).join('');
  let list = dayCard(calSel, true);
  for (let i = 1, shown = 0; i <= 366 && shown < 8; i++) { const c = dayCard(addDays(calSel, i), false); if (c) { list += c; shown++; } }
  const nToday = dayItems(today).evs.length;
  const sd = K.parseYmd(calSel);
  return `${hdr}
  <div class="title"><h1>Календар</h1><small>${MONTHS[sd.getMonth()][0].toUpperCase() + MONTHS[sd.getMonth()].slice(1)} ${sd.getFullYear()}${nToday ? ` · ${plural(nToday, 'събитие', 'събития')} днес` : ''}</small></div>
  ${seg}<section class="card"><div class="wk"><button class="wnav" data-act="cweek" data-n="-7" aria-label="Предишна седмица">‹</button>${strip}<button class="wnav" data-act="cweek" data-n="7" aria-label="Следваща седмица">›</button></div></section>
  ${list}${fab}`;
}
/** Upcoming events and open dated tasks on day d (on today: only what has not passed yet). */
function itemsOn(d, from = new Date(), who = 'all') {
  const { evs, tasks } = dayItems(d, who), t = hhmm(from), isToday = d === ymd(from);
  return evs.map((e) => ({ d, time: e.all_day ? '' : e.start_time || '', end: e.end_time || '', title: e.title }))
    .concat(tasks.filter((x) => !x.done).map((x) => ({ d, time: x.due_time || '', end: '', title: (() => { const t = x.title.replace(/@(асен|галя|крисия|всички)\s*/gi, '').trim(); return t ? t[0].toLocaleUpperCase('bg') + t.slice(1) : t; })() })))
    .filter((x) => !isToday || !x.time || (x.end || x.time) >= t)
    .sort((a, b) => (a.time || '99').localeCompare(b.time || '99'));
}
/** First upcoming item after today (searches up to a year ahead). */
function nextItem(from = new Date(), who = 'all') {
  const today = ymd(from);
  for (let i = 1; i <= 366; i++) { const l = itemsOn(addDays(today, i), from, who); if (l.length) return l[0]; }
  return null;
}
function whenLabel(d, from = new Date()) {
  const diff = K.dayDiff(ymd(from), d), x = K.parseYmd(d);
  if (diff === 0) return 'днес'; if (diff === 1) return 'утре';
  return `${DSHORT[x.getDay()]}, ${pad2(x.getDate())}.${pad2(x.getMonth() + 1)}${x.getFullYear() !== from.getFullYear() ? '.' + x.getFullYear() : ''}`;
}
function calTileLine(now = new Date()) {
  const today = ymd(now), list = itemsOn(today, now), hol = K.holidayOn(today);
  const late = data.tasks.filter((t) => taskState(t, now) === 'late').length;
  const first = list.find((x) => x.time) || list[0];
  const todayLine = (late ? `<span class="latel">${late === 1 ? '1 закъсняла задача' : late + ' закъснели задачи'}</span>` : '')
    + (first ? `Днес: <b>${first.time ? esc(first.time) + ' ' : ''}${esc(first.title)}</b>${list.length > 1 ? ` · още ${list.length - 1}` : ''}`
    : hol ? `Днес: ${esc(hol)}` : late ? '' : 'Днес нищо');
  const nx = nextItem(now);
  return todayLine + (nx ? `<br><span class="nextl">Следващо: <b>${esc(whenLabel(nx.d, now))}${nx.time ? ' ' + esc(nx.time) : ''} · ${esc(nx.title)}</b></span>` : '');
}
function eventSheet(orig, day) {
  const today = ymd(new Date()), tomorrow = addDays(today, 1);
  const e = orig ? { ...orig } : { id: uid(), title: '', person: cfg.me, date: day || today, all_day: false, start_time: null, end_time: null,
    remind_min: 60, repeat: 'none', created_by: cfg.me, created_at: nowIso() };
  const manual = new Set(orig ? ['person', 'date', 'start', 'end', 'repeat', 'all'] : []);
  let raw = orig ? orig.title : '', parsed = null;
  const dateKind = () => (e.date === today ? 'today' : e.date === tomorrow ? 'tomorrow' : 'date');
  const dLabel = (d) => { const x = K.parseYmd(d); return `${DSHORT[x.getDay()]}, ${x.getDate()} ${MSHORT[x.getMonth()]}`; };
  const chipsP = () => {
    if (!parsed) return '';
    const c = [parsed.date && dLabel(parsed.date), parsed.start && (parsed.start + (parsed.end ? '–' + parsed.end : '')), parsed.person && WHO[parsed.person],
      parsed.repeat && REPEAT_EV_SHORT[parsed.repeat], parsed.allDay && 'цял ден'].filter(Boolean);
    return c.length ? `<div class="parsed">${c.map((x) => `<span>${esc(x)}</span>`).join('')}</div>` : '';
  };
  const draw = () => `
    <div class="sh-h"><b>${orig ? 'Събитие' : 'Ново събитие'}</b></div>
    <input class="tin ev-in" id="et" aria-label="Събитие" value="${esc(raw)}" placeholder="Напр. Зъболекар @Галя петък 15:30" maxlength="140" autocomplete="off">
    <div id="eparsed">${chipsP()}</div>
    <div class="grp">За кого</div>
    <div class="whos">${['a', 'g', 'k', 'all'].map((p) => `<button class="wc2 ${e.person === p ? 'on' : ''}" data-who="${p}">${p === 'all' ? '<i class="allc">' + si('all', 17) + '</i>' : avatar(p, 'sm2')}${WHO[p]}</button>`).join('')}</div>
    <div class="grp">Кога</div>
    <div class="chs red">${[['today', 'Днес'], ['tomorrow', 'Утре']].map(([k, l]) => `<button class="${dateKind() === k ? 'on' : ''}" data-day="${k}">${l}</button>`).join('')}
      ${dateKind() === 'date' ? `<button class="on" data-day="date">${esc(dLabel(e.date))}</button>` : '<button data-day="date">Дата…</button>'}</div>
    ${dateKind() === 'date' ? `<input type="date" class="din" id="ed" value="${esc(e.date)}">` : ''}
    ${e.all_day ? '' : `<div class="row2 times"><span class="lbl2">От</span><input type="time" class="tm2" id="es" value="${esc(e.start_time || '')}">
      <span class="lbl2">до</span><input type="time" class="tm2" id="ee" value="${esc(e.end_time || '')}"></div>`}
    <div class="row2"><span class="lbl2">Цял ден</span><button class="sw red ${e.all_day ? 'on' : ''}" data-allday aria-label="Цял ден" style="margin-left:auto"><i></i></button></div>
    <div class="grp">Напомни</div>
    <div class="chs red">${REMIND.map(([v, l]) => `<button class="${e.remind_min === v ? 'on' : ''}" data-rem="${v}">${l}</button>`).join('')}</div>
    ${!cfg.sync ? '<div class="hintx">Напомнянията работят, след като свържеш семейството. <button class="lnk" data-act="me">Свържи</button></div>' : e.remind_min != null && pushState() !== 'on' ? '<div class="hintx">Напомнянията идват, когато известията са включени (Профил → Известия).</div>' : ''}
    <div class="grp">Повтаряне</div>
    <div class="chs red">${Object.entries(REPEAT_EV).map(([k, l]) => `<button class="${e.repeat === k ? 'on' : ''}" data-rep="${k}">${l}</button>`).join('')}</div>
    ${orig ? `<p class="note">Създадено от ${esc(WHO[e.created_by] || e.created_by || '—')} · ${esc(ago(e.created_at))}</p>` : ''}
    <div class="row">${orig ? `<button class="pill danger" data-del>${orig.repeat && orig.repeat !== 'none' ? 'Изтрий всички повторения' : 'Изтрий'}</button>` : ''}<button class="pill" data-save style="flex:2">${orig ? 'Запази' : 'Добави в календара'}</button></div>`;
  openSheet(`<div class="esheet">${draw()}</div>`, (sh) => {
    const box = $('.esheet', sh);
    const redraw = (focus) => {
      const pos = $('#et', box).selectionStart; box.innerHTML = draw();
      if (focus) { const i = $('#et', box); i.focus(); i.setSelectionRange(pos, pos); }
    };
    if (!orig) setTimeout(() => $('#et', box).focus(), 50);
    const apply = () => {
      parsed = K.parseEvent(raw, new Date());
      if (parsed.person && !manual.has('person')) e.person = parsed.person;
      if (parsed.date && !manual.has('date')) e.date = parsed.date;
      if (parsed.start && !manual.has('start')) { e.start_time = parsed.start; if (!manual.has('all')) e.all_day = false; }
      if (parsed.end && !manual.has('end')) e.end_time = parsed.end;
      if (parsed.repeat && !manual.has('repeat')) e.repeat = parsed.repeat;
      if (parsed.allDay && !manual.has('all') && !e.start_time) e.all_day = true;
      if (parsed.allDay && !manual.has('person') && !parsed.person) e.person = 'all';
      if (e.all_day && !manual.has('rem') && e.remind_min === 60) e.remind_min = 1440;
    };
    box.addEventListener('input', (ev) => {
      const id = ev.target.id;
      if (id === 'et') { raw = ev.target.value; const before = JSON.stringify(e); apply(); if (JSON.stringify(e) !== before) redraw(true); else $('#eparsed', box).innerHTML = chipsP(); }
      if (id === 'ed' && ev.target.value) { e.date = ev.target.value; manual.add('date'); }
      if (id === 'es') { e.start_time = ev.target.value || null; manual.add('start'); }
      if (id === 'ee') { e.end_time = ev.target.value || null; manual.add('end'); }
    });
    box.addEventListener('click', (ev) => {
      const w = ev.target.closest('[data-who]'); if (w) { e.person = w.dataset.who; manual.add('person'); redraw(); }
      const d = ev.target.closest('[data-day]');
      if (d) { const k = d.dataset.day; if (k !== 'date') e.date = k === 'today' ? today : tomorrow; else if (dateKind() !== 'date') e.date = addDays(today, 2); manual.add('date'); redraw();
        if (k === 'date') { const di = $('#ed', box); if (di) { di.focus(); try { di.showPicker(); } catch {} } } }
      if (ev.target.closest('[data-allday]')) { e.all_day = !e.all_day; manual.add('all'); if (e.all_day && !manual.has('rem') && e.remind_min === 60) e.remind_min = 1440; redraw(); }
      const r = ev.target.closest('[data-rem]'); if (r) { e.remind_min = r.dataset.rem === 'null' ? null : +r.dataset.rem; manual.add('rem'); redraw(); }
      const rp = ev.target.closest('[data-rep]'); if (rp) { e.repeat = rp.dataset.rep; manual.add('repeat'); redraw(); }
      if (ev.target.closest('[data-del]')) {
        const copy = { ...orig }; deleteLocal('events', orig.id); closeSheet();
        toast(orig.repeat && orig.repeat !== 'none' ? `Изтрита е цялата поредица „${orig.title}“` : 'Събитието е изтрито', 'Върни', () => upsertLocal('events', copy));
      }
      if (ev.target.closest('[data-save]')) {
        raw = $('#et', box).value; apply();
        let title = orig && raw === orig.title ? raw : (parsed.title || raw.trim());
        title = title.replace(/\s+/g, ' ').trim();
        if (!title) return fieldError($('#et', box), 'Напиши какво е събитието');
        e.title = title;
        if (!e.all_day && !e.start_time && !manual.has('all')) e.all_day = true; // a date without a time is an all-day event
        if (e.all_day) { e.start_time = null; e.end_time = null; }
        if (e.end_time && e.start_time && e.end_time <= e.start_time) return fieldError($('#ee', box), 'Краят е преди началото');
        upsertLocal('events', e); closeSheet();
        if (!orig) { const sd = e.date; toast(`Добавено за ${whenLabel(sd)}${e.start_time ? ' ' + e.start_time : ''}`, sd === calSel ? '' : 'Покажи', () => { calSel = sd; calMonth = sd.slice(0, 7); render(); }); }
        if (!orig || orig.person !== e.person) notifyAssigned(e, 'events');
        render();
      }
    });
    box.addEventListener('keydown', (ev) => { if (ev.target.id === 'et' && ev.key === 'Enter') { ev.preventDefault(); $('[data-save]', box).click(); } });
  });
}

// ================= notes =================
const NCOLORS = { yellow: '#FFF1A6', pink: '#FFD3E2', blue: '#CFE6FF', green: '#CFF2DA', orange: '#FFDDB5', violet: '#E3D7FF' };
const ncolor = (c) => NCOLORS[c] || NCOLORS.yellow;
/** small stable tilt per note, -2.5°…2.5° */
const tilt = (id) => { let h = 0; for (const ch of String(id)) h = (h * 31 + ch.charCodeAt(0)) | 0; return ((Math.abs(h) % 11) - 5) / 2; };
let noteQuery = '';
const isCheck = (l) => /^\s*\[( |x|х)\]\s?/i.test(l);
const isDone = (l) => /^\s*\[(x|х)\]/i.test(l);
function noteBodyHtml(body, limit = 8) {
  const lines = String(body || '').split('\n');
  const shown = lines.slice(0, limit);
  const html = shown.map((l, i) => isCheck(l)
    ? `<span class="nck ${isDone(l) ? 'on' : ''}" data-line="${i}"><i></i>${esc(l.replace(/^\s*\[( |x|х)\]\s?/i, ''))}</span>`
    : `<span class="nl">${esc(l) || '&nbsp;'}</span>`).join('');
  return html + (lines.length > limit ? '<span class="nl more">…</span>' : '');
}
const noteSort = (a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || String(b.updated_at || b.created_at).localeCompare(String(a.updated_at || a.created_at));
function noteCard(n) {
  const checks = String(n.body || '').split('\n').filter(isCheck), done = checks.filter(isDone).length;
  return `<article class="ncard" role="button" tabindex="0" aria-label="Бележка ${esc(n.title || String(n.body).split('\n')[0].slice(0, 40))}" style="background:${ncolor(n.color)};--r:${tilt(n.id)}deg" data-act="nopen" data-id="${esc(n.id)}">
    <i class="${n.pinned ? 'tack' : 'tape'}"></i>${n.title ? `<h2 class="nh">${esc(n.title)}</h2>` : ''}
    <div class="nbody">${noteBodyHtml(n.body, 6)}</div>
    <footer>${checks.length ? `<span>${done}/${checks.length}</span>` : ''}<span>${n.created_by && !PEOPLE[n.created_by] ? si('bot', 11) + esc(n.created_by) : esc(WHO[n.updated_by || n.created_by] || '')} · ${esc(ago(n.updated_at || n.created_at))}</span></footer>
  </article>`;
}
function notesView() {
  const q = noteQuery.trim().toLowerCase();
  const list = data.notes.filter((n) => !q || (n.title + '\n' + n.body).toLowerCase().includes(q)).sort(noteSort);
  const col = [[], []], hgt = [0, 0];
  for (const n of list) {
    const lines = String(n.body || '').split('\n').slice(0, 6).reduce((a, l) => a + Math.max(1, Math.ceil(l.length / 18)), 0);
    const h = 70 + (n.title ? 26 : 0) + Math.min(lines, 7) * 19;
    const c = hgt[0] <= hgt[1] ? 0 : 1; col[c].push(noteCard(n)); hgt[c] += h;
  }
  return `
  <div class="hdr"><button class="round-btn" data-act="go" data-to="home" aria-label="Назад">${ICON.back}</button><span class="sp"></span>${avatars('sm')}</div>
  <div class="title"><h1>Бележки</h1><small>${!data.notes.length ? 'Още няма бележки' : q ? `${list.length} от ${data.notes.length}` : plural(data.notes.length, 'бележка', 'бележки')}</small></div>
  <div class="nsearch"><input id="nq" type="search" aria-label="Търси в бележките" placeholder="Търси в бележките…" value="${esc(noteQuery)}" autocomplete="off"></div>
  ${list.length ? `<div class="board"><div class="ngrid"><div>${col[0].join('')}</div><div>${col[1].join('')}</div></div></div>`
    : `<div class="empty"><b>${q ? 'Нищо не намерих' : 'Няма бележки'}</b>${q ? '' : 'Натисни + — рецепта, пароли за Wi-Fi на гости, списък за багаж. За чеклист започни реда с [ ].'}</div>`}
  <button class="fab notes" data-act="new-note" aria-label="Нова бележка">${ICON.plus}</button>`;
}
/* Note editor: text paragraphs stay text boxes, checklist lines become real rows with a box. */
const CK_RE = /^\s*\[( |x|х)\]\s?/i;
function nedBlocks(body) {
  const out = [];
  for (const l of String(body || '').split('\n')) {
    if (isCheck(l)) out.push({ c: true, on: isDone(l), t: l.replace(CK_RE, '') });
    else if (out.length && !out[out.length - 1].c) out[out.length - 1].t += '\n' + l;
    else out.push({ c: false, t: l });
  }
  if (!out.length || out[0].c) out.unshift({ c: false, t: '' });
  return out;
}
const nedRow = (t = '', on = false) => `<div class="nrow ${on ? 'done' : ''}"><button type="button" class="nbox ${on ? 'on' : ''}" role="checkbox" aria-checked="${on}" aria-label="Отметка">${si('check', 14)}</button><input class="nri" value="${esc(t)}" placeholder="Нещо за отметка" aria-label="Ред от списъка" autocomplete="off"><button type="button" class="nrx" aria-label="Махни реда">${si('x', 14)}</button></div>`;
const nedText = (t = '', first = false) => `<textarea class="nta ntb" ${first ? 'id="nb" aria-label="Текст на бележката" placeholder="Текст…"' : 'aria-label="Текст" placeholder="Още текст…"'} rows="1">${esc(t)}</textarea>`;
const nedHtml = (body) => nedBlocks(body).map((b, i) => (b.c ? nedRow(b.t, b.on) : nedText(b.t, i === 0))).join('');
function nedValue(ned) {
  return [...ned.children].map((el) => el.matches('textarea') ? el.value.replace(/\s+$/, '')
    : (el.querySelector('.nri').value.trim() ? `[${el.querySelector('.nbox').classList.contains('on') ? 'x' : ' '}] ${el.querySelector('.nri').value.trim()}` : ''))
    .filter(Boolean).join('\n');
}
function nedGrow(ta) { ta.style.height = 'auto'; ta.style.height = Math.max(ta.id === 'nb' && ta.parentElement.children.length === 1 ? 160 : 40, ta.scrollHeight + 2) + 'px'; }
function noteSheet(orig) {
  const n = orig ? { ...orig } : { id: uid(), title: '', body: '', color: ['yellow', 'pink', 'blue', 'green', 'orange', 'violet'][Math.floor(Math.random() * 6)], pinned: false, created_by: cfg.me, created_at: nowIso() };
  openSheet(`<div class="nsheet">
    <div class="sh-h"><b>${orig ? 'Бележка' : 'Нова бележка'}</b><button class="pinb ${n.pinned ? 'on' : ''}" data-pin>${si('pin', 15)}<span>${n.pinned ? 'Закачена' : 'Закачи'}</span></button></div>
    <input class="tin" id="nt" aria-label="Заглавие" value="${esc(n.title)}" placeholder="Заглавие" maxlength="80" autocomplete="off">
    <div class="ned" id="ned">${nedHtml(n.body)}</div>
    <div class="nbar"><button class="pill light sm" data-addck>+ Ред с отметка</button>
      <span class="ncols">${Object.entries(NCOLORS).map(([k, c]) => `<button class="nc ${n.color === k ? 'on' : ''}" data-col="${k}" style="background:${c}" aria-label="Цвят"></button>`).join('')}</span></div>
    ${orig ? `<p class="note">Създадена от ${esc(WHO[n.created_by] || n.created_by || '—')} · ${esc(ago(n.created_at))}</p>` : ''}
    <div class="row">${orig ? '<button class="pill danger" data-del>Изтрий</button>' : ''}<button class="pill" data-save style="flex:2">${orig ? 'Запази' : 'Добави бележката'}</button></div></div>`, (sh) => {
    const ned = $('#ned', sh);
    const dirty = () => { sheetDirty = true; };
    const grow = () => ned.querySelectorAll('textarea').forEach(nedGrow);
    const rebuild = (focusLast) => { ned.innerHTML = nedHtml(nedValue(ned)); grow(); if (focusLast) { const r = ned.querySelectorAll('.nri'); r.length && r[r.length - 1].focus(); } };
    const addRowAfter = (el, focus = true) => {
      el.insertAdjacentHTML('afterend', nedRow()); const r = el.nextElementSibling; if (focus) r.querySelector('.nri').focus(); dirty(); return r;
    };
    grow(); new MutationObserver(grow).observe(ned, { childList: true });
    if (!orig) setTimeout(() => $('#nt', sh).focus(), 50);
    sh.addEventListener('click', (e) => {
      if (e.target.closest('[data-pin]')) { n.pinned = !n.pinned; const pb = e.target.closest('[data-pin]'); pb.classList.toggle('on', n.pinned); pb.querySelector('span').textContent = n.pinned ? 'Закачена' : 'Закачи'; }
      const c = e.target.closest('[data-col]');
      if (c) { n.color = c.dataset.col; sh.querySelectorAll('[data-col]').forEach((b) => b.classList.toggle('on', b === c)); }
      const box = e.target.closest('.nbox');
      if (box) { const on = !box.classList.contains('on'); box.classList.toggle('on', on); box.setAttribute('aria-checked', on); box.closest('.nrow').classList.toggle('done', on); dirty(); }
      const rx = e.target.closest('.nrx');
      if (rx) { const row = rx.closest('.nrow'); const prev = row.previousElementSibling; row.remove(); dirty(); (prev?.querySelector?.('.nri') || prev || $('#nb', sh))?.focus(); }
      if (e.target.closest('[data-addck]')) {
        const last = ned.lastElementChild;
        if (last.matches('textarea') && last.value.trim() === '' && last.id !== 'nb') { last.insertAdjacentHTML('beforebegin', nedRow()); last.previousElementSibling.querySelector('.nri').focus(); dirty(); }
        else addRowAfter(last);
      }
      if (e.target.closest('[data-del]')) {
        const copy = { ...orig }; deleteLocal('notes', orig.id); closeSheet(); if (route.startsWith('note/')) location.hash = 'notes';
        toast('Бележката е изтрита', 'Върни', () => upsertLocal('notes', copy));
      }
      if (e.target.closest('[data-save]')) {
        n.title = $('#nt', sh).value.trim(); n.body = nedValue(ned);
        if (!n.title && !n.body) return fieldError($('#nt', sh), 'Напиши заглавие или текст');
        n.updated_by = cfg.me; n.updated_at = nowIso();
        upsertLocal('notes', n); closeSheet();
        if (!orig) location.hash = 'note/' + encodeURIComponent(n.id);
      }
    });
    ned.addEventListener('input', (e) => { if (e.target.matches('textarea')) nedGrow(e.target); });
    // Lines typed as "[ ] …" in a text box turn into rows when you leave it.
    ned.addEventListener('focusout', (e) => {
      if (e.target.matches('textarea') && e.target.value.split('\n').some(isCheck)) setTimeout(() => { if (!ned.contains(document.activeElement) || document.activeElement.matches('textarea')) rebuild(false); }, 0);
    });
    ned.addEventListener('keydown', (e) => {
      const inp = e.target.closest('.nri'); if (!inp) return;
      const row = inp.closest('.nrow');
      if (e.key === 'Enter') {
        e.preventDefault();
        if (!inp.value.trim()) { // empty row + Enter: leave the list
          const nx = row.nextElementSibling;
          if (nx && nx.matches('textarea')) { row.remove(); nx.focus(); }
          else { row.insertAdjacentHTML('afterend', nedText()); const t = row.nextElementSibling; row.remove(); nedGrow(t); t.focus(); }
          dirty(); return;
        }
        addRowAfter(row);
      } else if (e.key === 'Backspace' && !inp.value) {
        e.preventDefault(); const prev = row.previousElementSibling; row.remove(); dirty();
        const f = prev?.querySelector?.('.nri') || prev; if (f) { f.focus(); const L = f.value.length; f.setSelectionRange?.(L, L); }
      }
    });
  });
}
function noteView(id) {
  const n = data.notes.find((x) => x.id === id);
  if (!n) return `<div class="hdr"><button class="round-btn" data-act="go" data-to="notes" aria-label="Назад">${ICON.back}</button></div><div class="empty"><b>Бележката я няма</b>Може да е изтрита.</div>`;
  const checks = String(n.body || '').split('\n').filter(isCheck), done = checks.filter(isDone).length;
  return `
  <div class="hdr"><button class="round-btn" data-act="go" data-to="notes" aria-label="Назад">${ICON.back}</button><span class="sp"></span>
    <button class="round-btn ${n.pinned ? 'pinned' : ''}" data-act="npin" data-id="${esc(n.id)}" aria-label="${n.pinned ? 'Откачи' : 'Закачи'}">${si('pin', 18)}</button>
    <button class="round-btn" data-act="nedit" data-id="${esc(n.id)}" aria-label="Редактирай"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/></svg></button></div>
  <div class="nfull-wrap"><article class="nfull" style="background:${ncolor(n.color)}" data-id="${esc(n.id)}">
    <i class="${n.pinned ? 'tack' : 'tape'}"></i>
    ${n.title ? `<h2>${esc(n.title)}</h2>` : ''}
    ${checks.length ? `<div class="nprog"><span style="width:${Math.round(done / checks.length * 100)}%"></span></div><small class="nprog-t">${done} от ${checks.length}</small>` : ''}
    <div class="nbody big" data-act="nline" data-id="${esc(n.id)}">${noteBodyHtml(n.body, 9999)}</div>
    <footer>${n.created_by && !PEOPLE[n.created_by] ? si('bot', 12) + esc(n.created_by) : esc(WHO[n.created_by] || '')} · ${esc(ago(n.created_at))}${n.updated_at && n.updated_by && new Date(n.updated_at) - new Date(n.created_at) > 120e3 ? ` · промяна: ${esc(WHO[n.updated_by] || n.updated_by)} ${esc(ago(n.updated_at))}` : ''}</footer>
  </article></div>`;
}
/** Tick a checklist line from the opened note. */
function toggleNoteLine(id, idx) {
  const n = data.notes.find((x) => x.id === id); if (!n) return;
  const lines = n.body.split('\n'); const l = lines[idx]; if (!isCheck(l)) return;
  lines[idx] = isDone(l) ? l.replace(/\[(x|х)\]/i, '[ ]') : l.replace('[ ]', '[x]');
  upsertLocal('notes', { ...n, body: lines.join('\n'), updated_by: cfg.me, updated_at: nowIso() });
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

const SI = {
  bot: '<rect x="5" y="8" width="14" height="11" rx="3"/><path d="M12 4.5V8M9.5 13.2v.6M14.5 13.2v.6M2.8 12.5v3M21.2 12.5v3"/>',
  bell: '<path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.6 1.8H4.4z"/><path d="M10 21a2.2 2.2 0 0 0 4 0"/>',
  pin: '<path d="M9 3.5h6l-1.2 5.3 3.4 3.4v2H6.8v-2l3.4-3.4z"/><path d="M12 14.2V21"/>',
  x: '<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>',
  warn: '<path d="M12 4l9 16H3z"/><path d="M12 10v4.2M12 17.2v.3"/>',
  repeat: '<path d="M16.5 3.5l3 3-3 3"/><path d="M4.5 11.5V10a3.5 3.5 0 0 1 3.5-3.5h11.5"/><path d="M7.5 20.5l-3-3 3-3"/><path d="M19.5 12.5V14a3.5 3.5 0 0 1-3.5 3.5H4.5"/>',
  off: '<path d="M4 4l16 16"/><path d="M8.5 5.6A7 7 0 0 1 19 12c0 1.3-.4 2.6-1 3.6M5.3 8.3A7 7 0 0 0 15.8 18"/>',
  all: '<circle cx="9" cy="9" r="3"/><circle cx="16.5" cy="10" r="2.4"/><path d="M3.8 19a5.2 5.2 0 0 1 10.4 0M14.5 18.5a4 4 0 0 1 6.5-2"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
};
const si = (n, size = 14) => `<svg class="si" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${SI[n]}</svg>`;
const ICON = {
  tasks: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7l2.2 2.2L10 5.5M13 7.5h7M4 15l2.2 2.2L10 13.5M13 15.5h7"/></svg>',
  shop: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 8h14l-1.3 10.2a2 2 0 0 1-2 1.8H8.3a2 2 0 0 1-2-1.8z"/><path d="M9 8V6.5a3 3 0 0 1 6 0V8"/></svg>',
  gear: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>',
  note: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 4h10l4 4v12H5z"/><path d="M15 4v4h4M8.5 12.5h7M8.5 16h5"/></svg>',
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
  const tOpen = openTasks();
  const forMe = tOpen.filter((t) => forPerson(t, cfg.me)).length;
  const late = tOpen.filter((t) => taskState(t, now) === 'late').length;
  const taskLine = !tOpen.length ? 'Няма отворени задачи'
    : `<b>${forMe} за теб</b>${late ? ` · ${late} ${late === 1 ? 'закъсняла' : 'закъснели'}` : ''}`;
  return `
  <div class="top">
    <div class="hello"><small>${esc(longDate(now))}</small><h1>${greeting(now)},<br>${esc(PEOPLE[cfg.me]?.name || '')}</h1></div>
    <div class="me-box">${avatars()}<button class="prof-chip" data-act="me">${ICON.gear} Профил</button></div>
  </div>
  <div class="grid">
    <button class="tile glass" data-act="go" data-to="tasks" id="tile-tasks">
      <span class="ico" style="background:var(--tasks);--sh:rgba(24,182,122,.35)">${ICON.tasks}</span>
      ${forMe ? `<span class="big ${late ? 'late' : ''}">${forMe}</span>` : ''}
      <h2 class="th">Задачи</h2><p>${taskLine}</p>
    </button>
    <button class="tile glass" data-act="go" data-to="shop" id="tile-shop">
      <span class="ico" style="background:var(--shop);--sh:rgba(255,138,31,.38)">${ICON.shop}</span>
      ${open.length ? `<span class="big">${open.length}</span>` : ''}
      <h2 class="th">Пазаруване</h2><p>${shopLine}</p>
    </button>
    <button class="tile glass" data-act="go" data-to="cal" id="tile-cal">
      <span class="ico cal-ico"><b>${esc(DSHORT[now.getDay()].toUpperCase())}</b><span>${now.getDate()}</span></span>
      <h2 class="th">Календар</h2><p>${calTileLine()}</p>
    </button>
    <button class="tile glass" data-act="go" data-to="notes" id="tile-notes">
      <span class="ico" style="background:var(--notes);--sh:rgba(40,50,70,.35)">${ICON.note}</span>
      <h2 class="th">Бележки</h2><p>${(() => { const n = data.notes.slice().sort(noteSort)[0]; return n ? `<b>${esc(n.title || String(n.body).split('\n')[0].replace(/^\s*\[( |x|х)\]\s?/i, ''))}</b>` : 'Рецепти, списъци, идеи'; })()}</p>
    </button>
    <button class="tile glass wide" data-act="agents" id="tile-bb">
      <span class="orb"></span>
      <div style="flex:1;text-align:left">${agentCardHtml()}</div>
    </button>
  </div>
  <p class="foot">${syncLabel()}</p>`;
}

function syncLabel() {
  return { local: 'Само на това устройство', online: '<i class="dot ok"></i>Синхронизирано', offline: si('off', 12) + ' Без връзка — ще се синхронизира', error: si('warn', 12) + ' Грешка при синхронизация' }[syncState];
}
function paintSync() { const f = $('.foot'); if (f) f.innerHTML = syncLabel(); }

function shopView() {
  const open = openItems();
  const byStore = new Map();
  for (const i of open) { if (!byStore.has(i.store_id)) byStore.set(i.store_id, []); byStore.get(i.store_id).push(i); }
  const order = visibleStores().map((s) => s.id);
  const ids = [...byStore.keys()].sort((a, b) => (order.indexOf(a) + 1 || 999) - (order.indexOf(b) + 1 || 999));
  if (filter !== 'all' && !byStore.has(filter)) filter = 'all';
  const shown = filter === 'all' ? ids : [filter];
  const done = doneItems().filter((i) => filter === 'all' || i.store_id === filter);
  const cards = shown.map((sid) => {
    const st = storeById(sid); const list = byStore.get(sid)
      .sort((a, b) => new Date(a.created_at) - new Date(b.created_at));
    return `<section class="card"><div class="store">${logo(st)}<b>${esc(st ? st.name : 'Без магазин')}</b><em>${list.length}</em></div>
      ${list.map((i, n) => (n ? '<div class="sep"></div>' : '') + itemRow(i)).join('')}</section>`;
  }).join('');
  const doneCard = done.length ? `<section class="card">
      <div class="coll"><button data-act="toggle-done" aria-expanded="${!!cfg.openDone}" style="display:flex;gap:6px;align-items:center">Купено скоро · ${done.length} ${ICON.chev}</button></div>
      ${cfg.openDone ? done.map((i, n) => (n ? '<div class="sep"></div>' : '') + itemRow(i)).join('') + '<div class="clr-row"><button class="clr" data-act="clear-done">Изчисти купеното</button></div>' : ''}</section>` : '';
  const last = (filter !== 'all' && storeById(filter)) || storeById(cfg.lastStore) || visibleStores()[0];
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
  const botIc = (w) => (w && !PEOPLE[w] ? si('bot', 11) : '');
  const sub = [i.note && esc(i.note), i.done ? `${botIc(i.done_by)}${esc(PEOPLE[i.done_by]?.name || i.done_by || '')} · ${esc(ago(i.done_at))}` : (by && i.added_by !== cfg.me ? `${esc(by.name)} · ${esc(ago(i.created_at))}` : !by && i.added_by ? `${botIc(i.added_by)}${esc(i.added_by)} · ${esc(ago(i.created_at))}` : '')].filter(Boolean).join(' · ');
  return `<div class="it ${i.done ? 'done' : ''}">
    <button class="box ${i.done ? 'ck' : ''}" data-act="check" data-id="${esc(i.id)}" aria-label="${i.done ? 'Върни' : 'Купено'}: ${esc(i.name)}"></button>
    <button class="nm" data-act="edit" data-id="${esc(i.id)}" style="text-align:left"><span>${esc(i.name)}</span>${sub ? `<small>${sub}</small>` : ''}</button>
    ${i.qty ? `<span class="qty">${esc(i.qty)}</span>` : ''}
    ${i.added_by && i.added_by !== cfg.me ? avatar(i.added_by, 'xs') : ''}
  </div>`;
}


function tasksView() {
  const now = new Date();
  const list = data.tasks.filter((t) => forPerson(t, taskFilter));
  const g = { late: [], today: [], later: [], nodate: [] };
  for (const t of list) { const st = taskState(t, now); if (st !== 'done') g[st].push(t); }
  const byDue = (a, b) => (a.due_date + (a.due_time || '99')).localeCompare(b.due_date + (b.due_time || '99'));
  g.late.sort(byDue); g.today.sort(byDue); g.later.sort(byDue);
  g.nodate.sort((a, b) => new Date(a.created_at) - new Date(b.created_at));
  const doneToday = list.filter((t) => t.done && t.done_at && ymd(new Date(t.done_at)) === ymd(now))
    .sort((a, b) => new Date(b.done_at) - new Date(a.done_at));
  const open = openTasks().length;
  const week = data.tasks.filter((t) => t.done && Date.now() - new Date(t.done_at) < 7 * DAY).length;
  const filters = [['all', 'Всички'], [cfg.me, 'Моите'], ...['a', 'g', 'k'].filter((p) => p !== cfg.me).map((p) => [p, WHO[p]])];
  const sec = (label, arr) => arr.length ? `<div class="lbl">${label}</div><section class="card">${arr.map((t, n) => (n ? '<div class="sep"></div>' : '') + taskRow(t, now)).join('')}</section>` : '';
  const any = g.late.length + g.today.length + g.later.length + g.nodate.length + doneToday.length;
  return `
  <div class="hdr"><button class="round-btn" data-act="go" data-to="home" aria-label="Назад">${ICON.back}</button><span class="sp"></span>${avatars('sm')}</div>
  <div class="title"><h1>Задачи</h1><small>${open ? plural(open, 'отворена', 'отворени') : 'Няма отворени'}${week ? ` · ${week} ${week === 1 ? 'свършена' : 'свършени'} тази седмица` : ''}</small></div>
  <nav class="seg">${filters.map(([k, l]) => `<button class="${taskFilter === k ? 'on' : ''}" data-act="tfilter" data-id="${k}">${k !== 'all' ? `<i class="dotp" style="background:var(--${{ a: 'asen', g: 'galya', k: 'krisia' }[k]})"></i>` : ''}${esc(l)}</button>`).join('')}</nav>
  ${pushBanner()}
  ${sec('ЗАКЪСНЕЛИ', g.late)}${sec('ДНЕС', g.today)}${sec('ПРЕДСТОЯЩИ', g.later)}${sec('БЕЗ СРОК', g.nodate)}${sec('СВЪРШЕНИ ДНЕС', doneToday)}
  ${any ? '' : `<div class="empty"><b>Няма задачи</b>Натисни + и напиши например „@Крисия подреди си стаята“.</div>`}
  <button class="fab" data-act="new-task" aria-label="Нова задача">${ICON.plus}</button>`;
}

function taskRow(t, now) {
  const st = taskState(t, now);
  const tags = [];
  if (st !== 'done' && t.due_date) tags.push(`<span class="tag ${st === 'late' ? 'late' : 'when'}">${esc(dueLabel(t, now))}</span>`);
  if (t.repeat && t.repeat !== 'none') tags.push(`<span class="tag when">${si('repeat', 11)}${REPEAT_SHORT[t.repeat]}</span>`);
  if (t.created_by && !PEOPLE[t.created_by] && st !== 'done') tags.push(`<span class="tag bot">${si('bot', 11)}${esc(t.created_by)}</span>`);
  if (st !== 'done') {
    if (t.assignee && t.assignee !== cfg.me) tags.push(`<span class="tag who ${t.assignee === 'all' ? 'c-all' : PEOPLE[t.assignee]?.cls || ''}">${esc(WHO[t.assignee] || '')}</span>`);
    if (t.created_by && PEOPLE[t.created_by] && t.created_by !== cfg.me) tags.push(`<span class="tag from">от ${esc(WHO[t.created_by])}</span>`);
  }
  return `<div class="tk ${t.done ? 'done' : ''}">
    <button class="box ${t.done ? 'ck' : ''}" data-act="tcheck" data-id="${esc(t.id)}" aria-label="${t.done ? 'Върни' : 'Свършено'}: ${esc(t.title)}"></button>
    <button class="tbody" data-act="tedit" data-id="${esc(t.id)}"><span class="nm">${titleHtml(t.title)}</span>${tags.length ? `<span class="meta">${tags.join('')}</span>` : ''}</button>
    ${t.done ? avatar(t.done_by, 'xs') : ''}
  </div>`;
}

function taskSheet(orig) {
  const now = new Date();
  const t = orig ? { ...orig } : { id: uid(), title: '', assignee: cfg.me, created_by: cfg.me, created_at: nowIso(), due_date: null, due_time: null,
    remind: true, repeat: 'none', next_id: null, done: false, done_by: null, done_at: null };
  let manualWho = !!orig;
  const today = ymd(now), tomorrow = addDays(today, 1), week = endOfWeek(now);
  const dueKind = () => !t.due_date ? 'none' : t.due_date === today ? 'today' : t.due_date === tomorrow ? 'tomorrow' : t.due_date === week ? 'week' : 'date';
  const draw = () => `
    <div class="sh-h"><b>${orig ? 'Задача' : 'Нова задача'}</b></div>
    <input class="tin" id="tt" aria-label="Задача" value="${esc(t.title)}" placeholder="Какво трябва да се направи?" maxlength="140" autocomplete="off">
    <div class="hintx">Напиши @ и име, за да отбележиш някого</div>
    <div class="grp">За кого</div>
    <div class="whos">${['a', 'g', 'k', 'all'].map((p) => `<button class="wc2 ${t.assignee === p ? 'on' : ''}" data-who="${p}">${p === 'all' ? '<i class="allc">' + si('all', 17) + '</i>' : avatar(p, 'sm2')}${WHO[p]}</button>`).join('')}</div>
    <div class="grp">Срок</div>
    <div class="chs">${[['none', 'Без срок'], ['today', 'Днес'], ['tomorrow', 'Утре'], ['week', 'Тази седмица'], ['date', 'Дата…']]
      .map(([k, l]) => `<button class="${(t.dueOpen && k === 'date' && !t.due_date) || (!(t.dueOpen && !t.due_date) && dueKind() === k) ? 'on' : ''}" data-due="${k}">${l}</button>`).join('')}</div>
    ${dueKind() === 'date' || t.dueOpen ? `<input type="date" class="din" id="td" aria-label="Дата" value="${esc(t.due_date || '')}" min="${today}">` : ''}
    ${t.due_date ? `<div class="row2"><span class="lbl2">Час</span><input type="time" class="tm2" id="tm" value="${esc(t.due_time || '')}">
      <span class="lbl2" style="margin-left:auto">Напомни</span><button class="sw ${t.remind ? 'on' : ''}" data-remind aria-label="Напомни"><i></i></button></div>
      ${!cfg.sync ? '<div class="hintx">Напомнянията работят, след като свържеш семейството. <button class="lnk" data-act="me">Свържи</button></div>' : t.remind && pushState() !== 'on' ? '<div class="hintx">Напомнянията идват, когато известията са включени (Профил → Известия).</div>' : ''}` : ''}
    <div class="grp">Повтаряне</div>
    <div class="chs">${Object.entries(REPEAT).map(([k, l]) => `<button class="${t.repeat === k ? 'on' : ''}" data-rep="${k}">${l}</button>`).join('')}</div>
    ${orig ? `<p class="note">Създадена от ${esc(WHO[t.created_by] || t.created_by || '—')} · ${esc(ago(t.created_at))}</p>` : ''}
    <div class="row">${orig ? '<button class="pill danger" data-del>Изтрий</button>' : ''}<button class="pill" data-save style="flex:2">${orig ? 'Запази' : 'Добави задачата'}</button></div>`;
  openSheet(`<div class="tsheet">${draw()}</div>`, (sh) => {
    const box = $('.tsheet', sh);
    const redraw = (focusTitle) => {
      const pos = $('#tt', box).selectionStart; box.innerHTML = draw();
      if (focusTitle) { const i = $('#tt', box); i.focus(); i.setSelectionRange(pos, pos); }
    };
    if (!orig) setTimeout(() => $('#tt', box).focus(), 50);
    box.addEventListener('input', (e) => {
      if (e.target.id === 'tt') {
        t.title = e.target.value;
        const w = detectAssignee(t.title);
        if (w && !manualWho && w !== t.assignee) { t.assignee = w; redraw(true); }
      }
      if (e.target.id === 'td') t.due_date = e.target.value || null;
      if (e.target.id === 'tm') t.due_time = e.target.value || null;
    });
    box.addEventListener('click', (e) => {
      const w = e.target.closest('[data-who]'); if (w) { t.assignee = w.dataset.who; manualWho = true; redraw(); }
      const d = e.target.closest('[data-due]');
      if (d) {
        const k = d.dataset.due;
        const picked = t.due_date && ![today, tomorrow, week].includes(t.due_date) ? t.due_date : null;
        t.due_date = { none: null, today, tomorrow, week, date: picked }[k];
        t.dueOpen = k === 'date';
        if (!t.due_date) t.due_time = null;
        redraw();
        if (k === 'date') { const di = $('#td', box); if (di) { di.focus(); try { di.showPicker(); } catch {} } }
      }
      if (e.target.closest('[data-remind]')) { t.remind = !t.remind; redraw(); }
      const r = e.target.closest('[data-rep]'); if (r) { t.repeat = r.dataset.rep; redraw(); }
      if (e.target.closest('[data-del]')) {
        const copy = { ...orig }; deleteLocal('tasks', orig.id); closeSheet();
        toast('Задачата е изтрита', 'Върни', () => upsertLocal('tasks', copy));
      }
      if (e.target.closest('[data-save]')) {
        t.title = $('#tt', box).value.trim().replace(/\s+/g, ' ');
        if (!t.title) return fieldError($('#tt', box), 'Напиши какво трябва да се направи');
        delete t.dueOpen; upsertLocal('tasks', t); closeSheet();
        if (!orig || orig.assignee !== t.assignee) notifyAssigned(t);
      }
    });
    box.addEventListener('keydown', (e) => { if (e.target.id === 'tt' && e.key === 'Enter') { e.preventDefault(); $('[data-save]', box).click(); } });
  });
}

function render() {
  if (!cfg.me) { app().innerHTML = ''; if (!$('.sheet')) whoSheet(true); return; }
  $('#wall').dataset.v = route.startsWith('note/') ? 'notes' : ['shop', 'tasks', 'cal', 'notes'].includes(route) ? route : 'home';
  const keepFocus = document.activeElement && document.activeElement.id === 'add-input';
  const draft = $('#add-input') ? $('#add-input').value : '';
  app().innerHTML = route === 'shop' ? shopView() : route === 'tasks' ? tasksView() : route === 'cal' ? calView() : route === 'notes' ? notesView() : route.startsWith('note/') ? noteView(decodeURIComponent(route.slice(5))) : homeView();
  if (route === 'shop') { const inp = $('#add-input'); inp.value = draft; if (keepFocus) inp.focus(); }
}

// ================= sheets =================
let sheetLocked = false, sheetDirty = false, sheetReturn = null;
function openSheet(html, onMount, locked = false) {
  if (!$('#sheet-root').innerHTML) sheetReturn = document.activeElement;
  sheetLocked = false; sheetDirty = false; $('#sheet-root').innerHTML = ''; sheetLocked = locked;
  $('#sheet-root').innerHTML = `<div class="scrim" ${locked ? '' : 'data-act="dismiss-sheet"'}></div><div class="sheet" role="dialog" aria-modal="true" tabindex="-1">${locked ? '<div class="grab"></div>' : '<button class="grab" data-act="dismiss-sheet" aria-label="Затвори"></button><button class="sh-x" data-act="dismiss-sheet" aria-label="Затвори">' + si('x', 16) + '</button>'}${html}</div>`;
  const sh = $('.sheet');
  const h = sh.querySelector('.sh-h b, h2'); if (h) { h.id = 'sheet-title'; sh.setAttribute('aria-labelledby', 'sheet-title'); }
  sh.addEventListener('input', () => { sheetDirty = true; });
  onMount && onMount(sh);
  // focus: an autofocused field wins, otherwise the sheet itself so keyboard and screen readers start inside it
  setTimeout(() => { const s2 = $('.sheet'); if (s2 && !s2.contains(document.activeElement)) s2.focus({ preventScroll: true }); }, 60);
}
function closeSheet(force) {
  if (sheetLocked && force !== true) return;
  const had = !!$('#sheet-root').innerHTML; sheetLocked = false; sheetDirty = false; $('#sheet-root').innerHTML = '';
  if (had && route === 'home' && cfg.me && force !== 'quiet') render();
  if (had && sheetReturn && document.contains(sheetReturn)) { try { sheetReturn.focus({ preventScroll: true }); } catch {} }
  sheetReturn = null;
}
/** Tap outside, ✕ or Esc: if something was typed, ask before throwing it away. */
function dismissSheet() {
  if (sheetLocked) return;
  const sh = $('.sheet'); if (!sh) return;
  if (!sheetDirty) return closeSheet();
  if (sh.querySelector('.discard')) return;
  sh.insertAdjacentHTML('beforeend', `<div class="discard" role="alertdialog" aria-label="Незапазени промени"><span>Имаш незапазени промени.</span>
    <button class="pill light sm" data-keep>Продължи</button><button class="pill danger sm" data-discard>Изхвърли</button></div>`);
  const d = sh.querySelector('.discard');
  d.querySelector('[data-keep]').focus();
  d.addEventListener('click', (e) => { if (e.target.closest('[data-discard]')) closeSheet(); else if (e.target.closest('[data-keep]')) d.remove(); });
}
// keep Tab inside an open sheet
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Tab') return;
  const sh = $('.sheet'); if (!sh) return;
  const f = [...sh.querySelectorAll('button,input,textarea,select,[tabindex]:not([tabindex="-1"])')].filter((x) => !x.disabled && x.offsetParent !== null);
  if (!f.length) return;
  const first = f[0], last = f[f.length - 1];
  if (e.shiftKey && (document.activeElement === first || document.activeElement === sh)) { e.preventDefault(); last.focus(); }
  else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  else if (!sh.contains(document.activeElement)) { e.preventDefault(); first.focus(); }
});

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
    <p class="note" style="margin-top:18px"><button class="lnk" data-editmode>Промени или махни магазин</button></p>`, (sh) => {
    const list = $('.list', sh);
    let editMode = false;
    $('.srch', sh).addEventListener('input', (e) => { list.innerHTML = draw(e.target.value); });
    sh.addEventListener('click', (e) => {
      if (e.target.closest('[data-editmode]')) { editMode = !editMode; sh.classList.toggle('editing', editMode); e.target.closest('[data-editmode]').textContent = editMode ? 'Готово — избери магазин' : 'Промени или махни магазин'; return; }
      const p = e.target.closest('[data-pick]');
      if (p && editMode) return newStoreSheet(storeById(p.dataset.pick), onPick);
      if (p) { closeSheet(); onPick(p.dataset.pick); }
      if (e.target.closest('[data-new]')) newStoreSheet(null, (id) => onPick(id));
    });
    let timer;
    sh.addEventListener('pointerdown', (e) => {
      const p = e.target.closest('[data-pick]'); if (!p) return;
      timer = setTimeout(() => { timer = null; newStoreSheet(storeById(p.dataset.pick), onPick); }, 550);
    });
    sh.addEventListener('pointerup', () => clearTimeout(timer));
    sh.addEventListener('pointercancel', () => clearTimeout(timer));
    sh.addEventListener('scroll', () => clearTimeout(timer), true);
    sh.addEventListener('pointermove', (e) => { if (Math.abs(e.movementX) + Math.abs(e.movementY) > 6) clearTimeout(timer); });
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
      if (e.target.closest('[data-del]')) { upsertLocal('stores', { ...s, hidden: true }); closeSheet(); toast(`${s.name} е махнат от списъка`, 'Върни', () => upsertLocal('stores', { ...s, hidden: false })); }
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
  openSheet(`<div class="sh-h"><b>Продукт</b></div>
    <div class="fld"><label for="in">Какво</label><input id="in" value="${esc(it.name)}" maxlength="80"></div>
    <div class="fld"><label for="iq">Количество</label><input id="iq" value="${esc(it.qty)}" placeholder="напр. 2 л, 10 бр" maxlength="20"></div>
    <div class="fld"><label for="io">Бележка</label><input id="io" value="${esc(it.note)}" placeholder="напр. голямата торба" maxlength="80"></div>
    <div class="fld"><label>Магазин</label><button class="pill light" data-store style="display:flex;gap:8px;align-items:center">${logo(st(), 's18')}<span>${esc(st() ? st().name : 'Избери')}</span></button></div>
    <p class="note">Добавено от ${esc(PEOPLE[it.added_by]?.name || it.added_by || '—')} · ${esc(ago(it.created_at))}</p>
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
        const name = $('#in', sh).value.trim(); if (!name) return fieldError($('#in', sh), 'Напиши какво да купим');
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
    ${first ? '<p class="note">Вкъщи е общият списък за пазаруване, задачите, календарът и бележките на семейството.</p>' : '<div class="grp" style="margin-top:6px">Ти си</div>'}
    <div class="who">${['a', 'g', 'k'].map((p) => `<button data-p="${p}" class="${p === me ? 'on' : ''}">${avatar(p)}${esc(PEOPLE[p].name)}</button>`).join('')}</div>
    ${first ? '' : `<div class="grp" style="margin-top:22px">Синхронизация</div>
      <p class="note">${s ? `Свързано със семейството. ${syncLabel()}` : 'Сега данните са само на това устройство.'}</p>
      <div class="row" style="margin-top:10px">${s ? '<button class="pill light" data-invite>Покани семейството</button><button class="pill light" data-showcode>Покажи кода</button>' : '<button class="pill light" data-connect>Свържи ново семейство</button><button class="pill light" data-act="have-code">Имам код</button>'}</div>
      ${s ? '<div class="codebox" id="codebox" hidden></div><p class="note" style="margin-top:8px"><button class="lnk" data-leave>Излез от семейството</button></p>' : ''}
      <div class="grp" style="margin-top:22px">Известия</div>
      <p class="note">${{ on: 'Включени на това устройство.', off: 'Изключени.', denied: 'Забранени в настройките на телефона.', 'ios-install': 'На iPhone първо добави Вкъщи на началния екран.', unsupported: 'Браузърът не ги поддържа.', local: 'Първо свържи семейството.' }[pushState()]}</p>
      ${['on', 'off', 'ios-install'].includes(pushState()) ? `<div class="row" style="margin-top:10px"><button class="pill light" data-act="${pushState() === 'on' ? 'push-off' : 'push-on'}">${pushState() === 'on' ? 'Изключи' : 'Включи известия'}</button></div>` : ''}
      <div class="grp" style="margin-top:22px">Резервно копие</div><p class="note">Сваля задачите, събитията, бележките и пазаруването в един файл. Добре е веднъж в месеца.${cfg.lastBackup ? ` Последно: ${esc(ago(cfg.lastBackup))}.` : ''}</p><div class="row" style="margin-top:10px"><button class="pill light" data-act="backup">Изтегли резервно копие</button></div>
      <p class="note credit">Вкъщи · създадено от Асен Димитров</p>
      ${s ? '<div class="grp" style="margin-top:22px">AI агенти</div><p class="note">Blue Boy (Muse) и други агенти с достъп до задачите, календара, бележките и пазаруването.</p><div class="row" style="margin-top:10px"><button class="pill light" data-act="agents">Управлявай агентите</button></div>' : ''}`}
    ${first && !s ? '<p class="note" style="text-align:center;margin-top:14px">Някой вече ползва Вкъщи? Помоли за линк за покана или <button class="lnk" data-act="have-code">въведи семейния код</button>.</p>' : ''}
    <div class="row"><button class="pill" data-ok ${me ? '' : 'disabled style="opacity:.4"'}>Готово</button></div>`, (sh) => {
    sh.addEventListener('click', async (e) => {
      const p = e.target.closest('[data-p]');
      if (p) { me = p.dataset.p; sh.querySelectorAll('[data-p]').forEach((b) => b.classList.toggle('on', b === p)); const ok = $('[data-ok]', sh); ok.disabled = false; ok.style.opacity = 1; }
      if (e.target.closest('[data-ok]') && me) { const ch = cfg.me !== me; const was = cfg.me; cfg.me = me; saveCfg(); closeSheet(); render(); if (ch) { resyncPush(); if (was) toast(`Вече си ${PEOPLE[me].name}`); } }
      if (e.target.closest('[data-connect]')) connectSheet();
      if (e.target.closest('[data-showcode]')) { const b = $('#codebox', sh); b.hidden = !b.hidden; b.textContent = cfg.sync.family; }
      if (e.target.closest('[data-leave]')) {
        const l = e.target.closest('[data-leave]');
        if (!l.dataset.sure) { l.dataset.sure = 1; l.textContent = 'Сигурен ли си? Натисни пак, за да излезеш'; return; }
        leaveFamily();
      }
      if (e.target.closest('[data-invite]')) {
        const payload = cfg.sync.url === PROJECT.url && cfg.sync.key === PROJECT.key ? { family: cfg.sync.family } : cfg.sync;
        const link = `${location.origin}${location.pathname}#join=${btoa(unescape(encodeURIComponent(JSON.stringify(payload))))}`;
        try { await navigator.clipboard.writeText(link); toast(`Линкът е копиран. Прати го на ${['a', 'g', 'k'].filter((p) => p !== cfg.me).map((p) => PEOPLE[p].name).join(' и ')}.`); }
        catch { prompt('Копирай този линк и го прати:', link); }
      }
    });
  });
}

function connectSheet() {
  const adv = !PROJECT.url;
  openSheet(`<div class="sh-h"><b>Свържи семейството</b></div>
    <p class="note">Прави се веднъж, на един телефон. После с „Покани семейството“ пращаш линк на останалите и те се свързват с едно докосване.</p>
    <div class="fld"><label for="cf">Семеен код</label><input id="cf" autocapitalize="off" value="${esc(randomCode())}">
      <div class="hint">Създаден е автоматично. Пази го като парола — с него се влиза в общите данни.</div></div>
    <details ${adv ? 'open' : ''} style="margin-top:12px"><summary class="note" style="cursor:pointer">Друг сървър (за напреднали)</summary>
      <div class="fld"><label for="cu">Supabase URL</label><input id="cu" value="${esc(PROJECT.url)}" autocapitalize="off" inputmode="url"></div>
      <div class="fld"><label for="ck">Публичен ключ</label><input id="ck" value="${esc(PROJECT.key)}" autocapitalize="off"></div>
    </details>
    <div class="row"><button class="pill light" data-cancel>Отказ</button><button class="pill" data-go>Свържи</button></div>
    <p class="note" style="margin-top:12px">Някой вече е свързал семейството? Тогава не правиш ново — <button class="lnk" data-act="have-code">въведи неговия код</button>.</p>`, (sh) => {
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
  const a = new Uint8Array(24); crypto.getRandomValues(a);
  return Array.from(a, (b) => 'abcdefghjkmnpqrstuvwxyz23456789'[b % 31]).join('');
}

/** Switch to the shared backend. Local items are carried over the first time. */
async function connect(sync, migrate) {
  if (!window.supabase) { toast('Няма връзка с интернет'); return false; }
  const prevItems = migrate ? data.items.slice() : [];
  const prevTasks = migrate ? data.tasks.slice() : [];
  const prevEvents = migrate ? data.events.slice() : [];
  const prevNotes = migrate ? data.notes.slice() : [];
  const prevStores = migrate ? data.stores.slice() : [];
  cfg.sync = sync; saveCfg();
  backend = SupaBackend;
  try {
    await SupaBackend.init(() => refresh());
    await refresh();
    if (syncState === 'error') throw new Error('sync');
    for (const it of prevItems) if (!data.items.some((x) => x.id === it.id)) upsertLocal('items', it);
    for (const t of prevTasks) if (!data.tasks.some((x) => x.id === t.id)) upsertLocal('tasks', t);
    for (const e of prevEvents) if (!data.events.some((x) => x.id === e.id)) upsertLocal('events', e);
    for (const n of prevNotes) if (!data.notes.some((x) => x.id === n.id)) upsertLocal('notes', n);
    // stores: add custom ones; on a brand-new family also keep local edits of the built-in ones (hidden, colour, name)
    for (const st of prevStores) {
      const remote = data.stores.find((x) => x.id === st.id);
      if (!remote || (SupaBackend.seeded && JSON.stringify([remote.name, remote.color, !!remote.hidden, remote.ord]) !== JSON.stringify([st.name, st.color, !!st.hidden, st.ord]))) upsertLocal('stores', st);
    }
    closeSheet(); toast('Свързано ✓'); return true;
  } catch (e) {
    console.warn(e); cfg.sync = null; saveCfg(); backend = LocalBackend; syncState = 'local';
    toast('Неуспешно свързване — провери интернета и семейния код'); return false;
  }
}

let toastTimer;
function toast(msg, actLabel, act) {
  const t = $('#toast');
  t.innerHTML = `<span>${esc(msg)}</span>${actLabel ? `<button>${esc(actLabel)}</button>` : ''}`;
  if (act && actLabel) t.querySelector('button').onclick = () => { act(); t.classList.remove('show'); t.innerHTML = ''; };
  t.classList.toggle('over-sheet', !!$('.sheet'));
  t.classList.add('show'); clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.classList.remove('show'); setTimeout(() => { if (!t.classList.contains('show')) t.innerHTML = ''; }, 400); }, actLabel ? 5000 : 2600);
}


// ================= notifications (Web Push) =================
const fnUrl = () => (cfg.sync?.url || PROJECT.url) + '/functions/v1/push';
const isIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
/** off | on | denied | ios-install | unsupported | local */
function pushState() {
  if (isIOS() && !standalone()) return 'ios-install';
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) return 'unsupported';
  if (Notification.permission === 'denied') return 'denied';
  if (!cfg.sync) return 'local';
  return cfg.pushOn && Notification.permission === 'granted' ? 'on' : 'off';
}
function b64ToBytes(b64) {
  const s = atob((b64 + '='.repeat((4 - (b64.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(s, (c) => c.charCodeAt(0));
}
async function saveSub(sub) {
  const j = sub.toJSON();
  const r = await SupaBackend.client.from('push_subs').upsert({ endpoint: j.endpoint, family: SupaBackend.family, person: cfg.me, sub: j });
  if (r.error) throw r.error;
}
async function enablePush() {
  const st = pushState();
  if (st === 'ios-install') return pushHelp();
  if (st === 'local') { toast('Първо свържи семейството'); return whoSheet(false); }
  if (st === 'unsupported') return toast('Този браузър не поддържа известия');
  if (st === 'denied') return toast('Известията са забранени — разреши ги от настройките на телефона');
  try {
    if (await Notification.requestPermission() !== 'granted') return toast('Известията не са разрешени');
    const reg = await navigator.serviceWorker.ready;
    let sub = await reg.pushManager.getSubscription();
    if (!sub) {
      const { key } = await (await fetch(fnUrl())).json();
      sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToBytes(key) });
    }
    await saveSub(sub);
    cfg.pushOn = true; saveCfg(); render();
    fetch(fnUrl(), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'test', family: cfg.sync.family, by: cfg.me }) }).catch(() => {});
    toast('Известията са включени ✓');
  } catch (e) { console.warn(e); toast('Неуспешно включване на известията'); }
}
async function disablePush() {
  try {
    const reg = await navigator.serviceWorker.ready; const sub = await reg.pushManager.getSubscription();
    if (sub) { await SupaBackend.client.from('push_subs').delete().eq('endpoint', sub.endpoint); await sub.unsubscribe(); }
  } catch (e) { console.warn(e); }
  cfg.pushOn = false; saveCfg(); render(); toast('Известията са изключени');
}
/** after switching person, the phone's subscription must point to the new person */
async function resyncPush() {
  if (pushState() !== 'on') return;
  try { const sub = await (await navigator.serviceWorker.ready).pushManager.getSubscription(); sub && await saveSub(sub); } catch (e) { console.warn(e); }
}
function notifyAssigned(t, table = 'tasks') {
  const who = table === 'events' ? t.person : t.assignee;
  if (!cfg.sync || !who || who === cfg.me) return;
  // wait until the row is saved, then ask the server to notify
  const fam = cfg.sync.family;
  setTimeout(() => fetch(fnUrl(), { method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'assigned', table, family: fam, id: t.id, by: cfg.me }) }).catch(() => {}), 1500);
}
function pushHelp() {
  openSheet(`<div class="sh-h"><b>Известия на iPhone</b></div>
    <p class="note">На iPhone известията работят, когато Вкъщи е добавено на началния екран:</p>
    <ol class="steps"><li>Отвори сайта в <b>Safari</b></li><li>Натисни <b>Сподели</b> (квадратчето със стрелка)</li>
    <li>Избери <b>Добави към началния екран</b></li><li>Отвори Вкъщи от иконата и натисни <b>Включи известия</b></li></ol>
    <div class="row"><button class="pill" data-act="close-sheet">Разбрах</button></div>`);
}
function pushBanner() {
  const st = pushState();
  if (st === 'on' || st === 'unsupported' || st === 'local' || cfg.pushHide) return '';
  const txt = st === 'ios-install' ? 'Добави Вкъщи на началния екран, за да получаваш напомняния'
    : st === 'denied' ? 'Разреши ги от настройките на браузъра за този сайт (иконката до адреса → Известия).' : 'Получавай напомняния и нови задачи';
  return `<section class="card pushb"><span class="bell">${si('bell', 22)}</span><div class="pb-t"><b>${st === 'denied' ? 'Известията са спрени' : 'Включи известия'}</b><small>${txt}</small></div>
    ${st === 'denied' ? '' : `<button class="pill sm" data-act="push-on">${st === 'ios-install' ? 'Как?' : 'Включи'}</button>`}
    <button class="x" data-act="push-hide" aria-label="Скрий">${si('x', 14)}</button></section>`;
}

// ================= AI agents (MCP) =================
const agentUrl = () => (cfg.sync?.url || PROJECT.url) + '/functions/v1/agent';
async function sha256hex(s) {
  const b = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));
  return Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
}
function newAgentKey() {
  const a = crypto.getRandomValues(new Uint8Array(32));
  return 'vk_' + Array.from(a, (b) => 'abcdefghjkmnpqrstuvwxyz23456789ABCDEFGHJKLMNPQRSTUVWXYZ'[b % 55]).join('');
}
const musePrompt = (name) => `Create a Custom Connector for the "Вкъщи" remote MCP server and connect to it:
- Name: Вкъщи
- Transport: remote streamable HTTP
- URL: ${agentUrl()}
- Auth: API key sent in the x-vk-key header
After connecting, call get_overview and tell me what is planned today. You are ${name}.`;
async function copyText(t, ok) {
  try { await navigator.clipboard.writeText(t); toast(ok); } catch { prompt('Копирай:', t); }
}
async function agentsSheet() {
  if (!cfg.sync) { toast('Първо свържи семейството'); return whoSheet(false); }
  openSheet('<div class="sh-h"><b>AI агенти</b></div><p class="note">Зареждам…</p>');
  const r = await SupaBackend.client.from('agent_keys').select('id, name, scope, key_hint, created_at, last_used, revoked').eq('family', SupaBackend.family).order('created_at');
  const keys = (r.data || []).filter((k) => !k.revoked);
  openSheet(`<div class="sh-h"><b>AI агенти</b></div>
    <p class="note">Агентите (напр. Blue Boy в Muse) виждат и добавят задачи, събития, бележки и покупки. Всеки агент има свой ключ, който може да спреш по всяко време.</p>
    ${keys.length ? `<section class="card ak-list">${keys.map((k, i) => `${i ? '<div class="sep"></div>' : ''}<div class="ak">
      <span class="ak-ic">${si('bot', 22)}</span><div class="ak-t"><b>${esc(k.name)}</b><small>${k.scope === 'write' ? 'Чете и пише' : 'Само чете'} · …${esc(k.key_hint || '')} · ${k.last_used ? 'ползван ' + esc(ago(k.last_used)) : 'още не е ползван'}</small></div>
      <button class="pill danger sm" data-revoke="${esc(k.id)}">Спри</button></div>`).join('')}</section>` : '<p class="note">Още няма свързани агенти.</p>'}
    <div class="grp" style="margin-top:20px">Нов агент</div>
    <div class="fld"><label for="an">Име</label><input id="an" value="${keys.some((k) => k.name === 'Blue Boy') ? '' : 'Blue Boy'}" maxlength="30" placeholder="напр. GPT Astra"></div>
    <div class="chs" style="margin-top:10px"><button class="on" data-scope="write">Чете и пише</button><button data-scope="read">Само чете</button></div>
    <div class="row"><button class="pill" data-mk style="flex:2">Създай ключ</button></div>`, (sh) => {
    let scope = 'write';
    sh.addEventListener('click', async (e) => {
      const sc = e.target.closest('[data-scope]');
      if (sc) { scope = sc.dataset.scope; sh.querySelectorAll('[data-scope]').forEach((b) => b.classList.toggle('on', b === sc)); }
      const rv = e.target.closest('[data-revoke]');
      if (rv) {
        const x = await SupaBackend.client.from('agent_keys').update({ revoked: true }).eq('id', rv.dataset.revoke).eq('family', SupaBackend.family);
        agentInfoAt = 0; agentInfo = null; toast(x.error ? 'Неуспешно' : 'Ключът е спрян'); agentsSheet();
      }
      if (e.target.closest('[data-mk]')) {
        const name = $('#an', sh).value.trim().replace(/\s+/g, ' ');
        if (!name) return $('#an', sh).focus();
        const key = newAgentKey();
        const x = await SupaBackend.client.from('agent_keys').insert({ family: SupaBackend.family, name, scope, key_hash: await sha256hex(key), key_hint: key.slice(-4), created_by: cfg.me });
        if (x.error) { console.warn(x.error); return toast('Неуспешно създаване на ключ'); }
        agentInfoAt = 0; agentInfo = null; keyShownSheet(name, scope, key);
      }
    });
  });
}
function keyShownSheet(name, scope, key) {
  openSheet(`<div class="sh-h"><b>Ключ за ${esc(name)}</b></div>
    <p class="note"><b>Показва се само сега.</b> Копирай го и го постави в Muse, когато покаже бутона за ключ. Не го пращай в чат.</p>
    <div class="keybox" id="kb">${esc(key)}</div>
    <div class="row"><button class="pill" data-ck style="flex:2">Копирай ключа</button></div>
    <div class="grp" style="margin-top:18px">Свързване в Muse</div>
    <ol class="steps"><li>Отвори Muse и започни нов чат</li><li>Копирай съобщението по-долу и го прати</li>
      <li>Muse ще покаже бутон за ключа — постави ключа и натисни <b>Add</b></li></ol>
    <pre class="mprompt">${esc(musePrompt(name))}</pre>
    <div class="row"><button class="pill light" data-cp style="flex:2">Копирай съобщението за Muse</button></div>
    <div class="row"><button class="pill light" data-done>Готово</button></div>`, (sh) => {
    let copied = false;
    sh.addEventListener('click', (e) => {
      const d = e.target.closest('[data-done]');
      if (d) {
        if (!copied && !d.dataset.sure) { d.dataset.sure = 1; d.textContent = 'Не си копирал ключа — натисни пак, за да затвориш'; return; }
        agentInfoAt = 0; agentInfo = null; closeSheet(true);
      }
      if (e.target.closest('[data-ck]')) { copied = true; copyText(key, 'Ключът е копиран'); }
      if (e.target.closest('[data-cp]')) copyText(musePrompt(name), 'Съобщението е копирано');
    });
  }, true);
}

/** Download everything of the family as one JSON file (kept on the phone/computer as a backup). */
function downloadBackup() {
  const pick = (arr, drop = []) => (arr || []).map((r) => { const o = { ...r }; for (const k of ['family', ...drop]) delete o[k]; return o; });
  const out = { app: 'Вкъщи', version: 1, exported_at: nowIso(), exported_by: cfg.me,
    stores: pick(data.stores), items: pick(data.items), tasks: pick(data.tasks), events: pick(data.events), notes: pick(data.notes) };
  const blob = new Blob([JSON.stringify(out, null, 1)], { type: 'application/json' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `vkashti-backup-${ymd(new Date())}.json`;
  document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  cfg.lastBackup = nowIso(); saveCfg();
  toast(`Копието е свалено: ${data.items.length + data.tasks.length + data.events.length + data.notes.length} записа`);
}

// ================= Blue Boy card on home =================
let agentInfo = null, agentInfoAt = 0;
/** Active agent keys of the family (names + last use). Refreshed at most once a minute. */
async function loadAgentInfo() {
  if (!cfg.sync || backend !== SupaBackend || Date.now() - agentInfoAt < 60e3) return;
  agentInfoAt = Date.now();
  const r = await SupaBackend.client.from('agent_keys').select('name, scope, last_used, revoked').eq('family', SupaBackend.family);
  if (r.error) return;
  agentInfo = (r.data || []).filter((k) => !k.revoked);
  if (route === 'home') render();
}
/** Latest thing any agent added or changed, across tasks, events, notes and shopping. */
function lastAgentAction() {
  const bot = (x) => x && !PEOPLE[x];
  const acts = [];
  for (const t of data.tasks) if (bot(t.created_by)) acts.push({ who: t.created_by, at: t.created_at, what: `задача „${t.title.replace(/@(асен|галя|крисия|всички)\s*/gi, '')}“` });
  for (const e of data.events) if (bot(e.created_by)) acts.push({ who: e.created_by, at: e.created_at, what: `в календара „${e.title}“` });
  for (const n of data.notes) if (bot(n.updated_by || n.created_by)) acts.push({ who: n.updated_by || n.created_by, at: n.updated_at || n.created_at, what: `бележка „${n.title || String(n.body).split('\n')[0]}“` });
  for (const i of data.items) if (bot(i.added_by)) acts.push({ who: i.added_by, at: i.created_at, what: `за пазаруване „${i.name}“` });
  return acts.filter((a) => a.at).sort((a, b) => String(b.at).localeCompare(String(a.at)))[0] || null;
}
function agentCardHtml() {
  if (!cfg.sync) return '<h2 class="th">Blue Boy</h2><p>Свържи семейството от Профил, за да добавиш AI агент.</p>';
  loadAgentInfo();
  const keys = agentInfo || [], last = lastAgentAction();
  const bb = keys.find((k) => k.name === 'Blue Boy') || keys[0];
  const name = bb ? bb.name : 'Blue Boy';
  const status = !agentInfo ? '' : bb ? (bb.last_used ? '<span class="tag-on">● свързан</span>' : '<span class="tag-soon">ключ създаден — чака Muse</span>') : '<span class="tag-soon">не е свързан</span>';
  const line = last ? `${si('bot', 13)} Последно добави ${esc(last.what)} · ${esc(ago(last.at))}`
    : bb ? (bb.last_used ? `Последно четене ${esc(ago(bb.last_used))}. Още не е добавял нищо.` : 'Прати съобщението в Muse и постави ключа, за да се свърже.')
    : agentInfo ? 'Натисни, за да свържеш Blue Boy (Muse) със задачите, календара, бележките и пазаруването.' : 'Зареждам…';
  return `<h2 class="th">${esc(name)}${status}${keys.length > 1 ? `<span class="tag-soon">+${keys.length - 1}</span>` : ''}</h2><p>${line}</p>`;
}

/** Show a short message under a field and keep the sheet open. */
function fieldError(input, msg) {
  if (!input) return;
  let h = input.parentElement.querySelector(`.ferr[data-for="${input.id}"]`);
  if (!h) { h = document.createElement('div'); h.className = 'ferr'; h.dataset.for = input.id; h.setAttribute('role', 'alert'); input.insertAdjacentElement('afterend', h); }
  h.textContent = msg; input.setAttribute('aria-invalid', 'true'); input.focus();
  input.addEventListener('input', () => { h.remove(); input.removeAttribute('aria-invalid'); }, { once: true });
}

// ================= accessibility pass =================
/** Toggle buttons say whether they are on; switches say whether they are checked. Runs after every DOM change. */
function a11yPass() {
  document.querySelectorAll('.chs button, .whos button, .seg button, .vswitch button, .ncols button, .sti, [data-pin], [data-scope]').forEach((b) => b.setAttribute('aria-pressed', b.classList.contains('on')));
  document.querySelectorAll('button.sw').forEach((b) => { b.setAttribute('role', 'switch'); b.setAttribute('aria-checked', b.classList.contains('on')); });
}
let a11yQueued = false;
new MutationObserver(() => { if (a11yQueued) return; a11yQueued = true; requestAnimationFrame(() => { a11yQueued = false; a11yPass(); }); })
  .observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });

// ================= events =================
document.addEventListener('input', (e) => {
  if (e.target.id !== 'nq') return;
  noteQuery = e.target.value; const pos = e.target.selectionStart; render();
  const q = $('#nq'); if (q) { q.focus(); q.setSelectionRange(pos, pos); }
});
document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-act]'); if (!el) return;
  const act = el.dataset.act;
  if (act === 'go') { if (el.dataset.to === 'cal' && route !== 'cal') { calSel = ymd(new Date()); calMonth = calSel.slice(0, 7); } location.hash = el.dataset.to; }
  else if (act === 'ctoday') { calSel = ymd(new Date()); calMonth = calSel.slice(0, 7); render(); }
  else if (act === 'soon') toast(`${el.dataset.what} идват в следващата версия`);
  else if (act === 'me') whoSheet(false);
  else if (act === 'filter') { filter = el.dataset.id; render(); }
  else if (act === 'check') toggleItem(el.dataset.id);
  else if (act === 'edit') { const it = data.items.find((i) => i.id === el.dataset.id); it && itemSheet(it); }
  else if (act === 'toggle-done') { cfg.openDone = !cfg.openDone; saveCfg(); render(); }
  else if (act === 'clear-done') { const gone = doneItems().filter((i) => filter === 'all' || i.store_id === filter).map((i) => ({ ...i })); for (const i of gone) deleteLocal('items', i.id); toast(`Изчистени ${gone.length}`, 'Върни', () => gone.forEach((i) => upsertLocal('items', i))); }
  else if (act === 'pick-store') storeSheet('select', filter !== 'all' ? filter : cfg.lastStore, (id) => { cfg.lastStore = id; if (filter !== 'all') filter = id; saveCfg(); render(); $('#add-input') && $('#add-input').focus(); });
  else if (act === 'close-sheet') closeSheet();
  else if (act === 'dismiss-sheet') dismissSheet();
  else if (act === 'tfilter') { taskFilter = el.dataset.id; render(); }
  else if (act === 'tcheck') toggleTask(el.dataset.id);
  else if (act === 'tedit') { const t = data.tasks.find((x) => x.id === el.dataset.id); t && taskSheet(t); }
  else if (act === 'new-task') taskSheet(null);
  else if (act === 'cfilter') { calFilter = el.dataset.id; render(); }
  else if (act === 'cmode') { calMode = calMode === 'list' ? 'month' : 'list'; calMonth = calSel.slice(0, 7); render(); }
  else if (act === 'cday') { calSel = el.dataset.d; if (calSel.slice(0, 7) !== calMonth) calMonth = calSel.slice(0, 7); render(); }
  else if (act === 'cweek') { calSel = addDays(calSel, +el.dataset.n); calMonth = calSel.slice(0, 7); render(); }
  else if (act === 'cmonth') { const [y, m] = calMonth.split('-').map(Number); const d = new Date(y, m - 1 + +el.dataset.n, 1); calMonth = ymd(d).slice(0, 7);
    calSel = calMonth === ymd(new Date()).slice(0, 7) ? ymd(new Date()) : `${calMonth}-01`; render(); }
  else if (act === 'new-event') eventSheet(null, calSel);
  else if (act === 'eedit') { const ev = data.events.find((x) => x.id === el.dataset.id); ev && eventSheet(ev); }
  else if (act === 'agents') agentsSheet();
  else if (act === 'backup') downloadBackup();
  else if (act === 'have-code') codeSheet();
  else if (act === 'new-note') noteSheet(null);
  else if (act === 'nopen') { const ck = e.target.closest('.nck i') && e.target.closest('.nck'); if (ck) toggleNoteLine(el.dataset.id, +ck.dataset.line); else location.hash = 'note/' + encodeURIComponent(el.dataset.id); }
  else if (act === 'nedit') { const n = data.notes.find((x) => x.id === el.dataset.id); n && noteSheet(n); }
  else if (act === 'npin') { const n = data.notes.find((x) => x.id === el.dataset.id); n && upsertLocal('notes', { ...n, pinned: !n.pinned, updated_by: cfg.me, updated_at: nowIso() }); }
  else if (act === 'nline') { const ck = e.target.closest('.nck'); if (ck) toggleNoteLine(el.dataset.id, +ck.dataset.line); }
  else if (act === 'push-on') enablePush();
  else if (act === 'push-off') disablePush();
  else if (act === 'push-hide') { cfg.pushHide = true; saveCfg(); render(); }
});
document.addEventListener('submit', (e) => {
  if (e.target.id !== 'add-form') return;
  e.preventDefault();
  const inp = $('#add-input'); const v = inp.value.trim(); if (!v) return;
  const store = filter !== 'all' ? filter : cfg.lastStore;
  inp.value = '';
  // "мляко, хляб, 3 яйца" → three items; "2,5 л" stays one (comma between digits)
  const parts = v.split(/,(?!\d)|;|\n/).map((x) => x.trim()).filter(Boolean);
  for (const part of parts) addItem(part, storeById(store) ? store : visibleStores()[0]?.id);
  if (parts.length > 1) toast(`Добавени ${parts.length}`);
  inp.focus();
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') return dismissSheet();
  // cards built as role=button (sticky notes) open with Enter / Space like real buttons
  const rb = e.target.closest && e.target.closest('[role=button][data-act]');
  if (rb && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); rb.click(); }
});
window.addEventListener('hashchange', () => {
  const h = location.hash.replace('#', '');
  if (h.startsWith('join=')) return join(h.slice(5));
  route = h || 'home'; closeSheet(); render(); window.scrollTo(0, 0);
});
document.addEventListener('visibilitychange', () => { if (!document.hidden && backend === SupaBackend) refresh(); });
setInterval(() => { if (!document.hidden && route === 'home') render(); }, 60_000);

const localCount = () => data.items.length + data.tasks.length + data.events.length + data.notes.length + data.stores.filter((x) => !DEFAULT_STORES.some((d) => d.id === x.id)).length;
/** Open an invite: ask before switching families, and ask whether to bring this phone's own things along. */
async function join(code) {
  let sync;
  try { sync = { url: PROJECT.url, key: PROJECT.key, ...JSON.parse(decodeURIComponent(escape(atob(code)))) }; }
  catch { return toast('Линкът за покана не е валиден'); }
  history.replaceState(null, '', location.pathname + '#home'); route = 'home'; render();
  if (!sync.family || sync.family.length < 20) return toast('Линкът за покана не е валиден');
  if (cfg.sync && cfg.sync.family === sync.family) return toast('Вече си в това семейство');
  const go = async (migrate) => { if (cfg.sync) leaveFamily(true); if (await connect(sync, migrate) && !cfg.me) whoSheet(true); };
  if (cfg.sync) {
    return openSheet(`<div class="sh-h"><b>Друго семейство?</b></div>
      <p class="note">Този телефон вече е свързан с друго семейство. Ако минеш към новото, ще виждаш само неговите неща.</p>
      <div class="row"><button class="pill light" data-act="close-sheet">Остани</button><button class="pill" data-sw>Мини към новото</button></div>`,
      (sh) => sh.addEventListener('click', (e) => { if (e.target.closest('[data-sw]')) go(false); }));
  }
  const n = localCount();
  if (!n) return go(false);
  openSheet(`<div class="sh-h"><b>Влизане в семейството</b></div>
    <p class="note">На този телефон вече има ${n === 1 ? '1 нещо' : n + ' неща'} (покупки, задачи, събития или бележки). Да ги добавя ли към общите, за да ги виждат и другите?</p>
    <div class="row"><button class="pill light" data-no>Не, остави ги</button><button class="pill" data-yes>Да, добави ги</button></div>`,
    (sh) => sh.addEventListener('click', (e) => { if (e.target.closest('[data-yes]')) go(true); if (e.target.closest('[data-no]')) go(false); }));
}
/** Disconnect this device from the family; what is on the phone stays as a local copy. */
function leaveFamily(silent) {
  try { SupaBackend.chan && SupaBackend.chan.unsubscribe(); } catch {}
  cfg.sync = null; cfg.pushOn = false; saveCfg(); backend = LocalBackend; syncState = 'local'; persist();
  if (!silent) { closeSheet(true); render(); toast('Излезе от семейството. Нещата остават само на този телефон.'); }
}
function codeSheet() {
  openSheet(`<div class="sh-h"><b>Имам семеен код</b></div>
    <p class="note">Попитай този, който е свързал семейството: Профил → „Покажи кода“. Или просто отвори линка за покана, който ти е пратил.</p>
    <div class="fld"><label for="jc">Семеен код</label><input id="jc" autocapitalize="off" autocomplete="off" placeholder="поне 20 знака"></div>
    <div class="row"><button class="pill light" data-act="close-sheet">Отказ</button><button class="pill" data-jc>Влез</button></div>`, (sh) => {
    sh.addEventListener('click', (e) => {
      if (!e.target.closest('[data-jc]')) return;
      const c = $('#jc', sh).value.trim();
      if (c.length < 20) return toast('Кодът е поне 20 знака');
      join(btoa(unescape(encodeURIComponent(JSON.stringify({ family: c })))));
    });
  });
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
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
  // a new version takes over at once and the page reloads once, so nobody keeps an old app after an update
  const hadSW = !!navigator.serviceWorker.controller; let reloaded = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (hadSW && !reloaded && !$('.sheet')) { reloaded = true; location.reload(); } });
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then((r) => r.update()).catch(() => {});
}
window.__vk = { pushState, singular, lastAgentAction, nextItem, calTileLine, toggleNoteLine, dayItems, get calSel() { return calSel; }, b64ToBytes, parseEntry, detectAssignee, taskState, dueLabel, nextDue, addMonth, get data() { return data; }, cfg }; // for tests
start();
})();

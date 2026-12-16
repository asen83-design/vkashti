/* Вкъщи — календар: дати, повторения, български празници, разпознаване на текст.
   Чиста логика без DOM, за да се тества отделно (node cal-core.test.mjs). */
(function (root) {
  const pad2 = (n) => String(n).padStart(2, '0');
  const ymd = (d) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
  const parseYmd = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
  const addDays = (s, n) => { const d = parseYmd(s); d.setDate(d.getDate() + n); return ymd(d); };
  const dayDiff = (a, b) => Math.round((parseYmd(b) - parseYmd(a)) / 864e5);
  const lastDay = (y, m) => new Date(y, m + 1, 0).getDate();

  /** Православен Великден (Meeus, юлиански → григориански, 1900–2099). */
  function orthodoxEaster(y) {
    const a = y % 4, b = y % 7, c = y % 19, d = (19 * c + 15) % 30, e = (2 * a + 4 * b - d + 34) % 7;
    const m = Math.floor((d + e + 114) / 31), day = ((d + e + 114) % 31) + 1;
    const dt = new Date(y, m - 1, day); dt.setDate(dt.getDate() + 13); return ymd(dt);
  }
  const hcache = {};
  /** Официални празници и почивни дни в България за дадена година: { 'YYYY-MM-DD': 'име' }. */
  function holidays(y) {
    if (hcache[y]) return hcache[y];
    const h = {};
    const fixed = [['01-01', 'Нова година'], ['03-03', 'Ден на Освобождението'], ['05-01', 'Ден на труда'],
      ['05-06', 'Гергьовден'], ['05-24', 'Ден на буквите'], ['09-06', 'Ден на Съединението'], ['09-22', 'Ден на Независимостта']];
    const e = orthodoxEaster(y);
    const easter = [[addDays(e, -2), 'Разпети петък'], [addDays(e, -1), 'Велика събота'], [e, 'Великден'], [addDays(e, 1), 'Великден (втори ден)']];
    const xmas = [[`${y}-12-24`, 'Бъдни вечер'], [`${y}-12-25`, 'Коледа'], [`${y}-12-26`, 'Коледа']];
    const add = (d, n) => { h[d] = h[d] ? `${h[d]} · ${n}` : n; }; // two holidays can fall on one day (1 май 2027 = Велика събота)
    for (const [md, n] of fixed) add(`${y}-${md}`, n);
    for (const [d, n] of easter.concat(xmas)) add(d, n);
    const weekend = (d) => [0, 6].includes(parseYmd(d).getDay());
    const nextWork = (d) => { let x = addDays(d, 1); while (weekend(x) || h[x]) x = addDays(x, 1); return x; };
    // празник в събота/неделя → следващият работен ден е почивен (без Великден)
    for (const [md, n] of fixed) { const d = `${y}-${md}`; if (weekend(d)) h[nextWork(d)] = `Почивен ден (${n})`; }
    let last = `${y}-12-26`;
    for (const [d] of xmas) if (weekend(d)) { last = nextWork(last); h[last] = 'Почивен ден (Коледа)'; }
    return (hcache[y] = h);
  }
  const holidayOn = (d) => holidays(+d.slice(0, 4))[d] || null;

  /** Случва ли се събитието на дата d (с повторенията)? */
  function occursOn(ev, d) {
    if (!ev.date || d < ev.date) return false;
    const r = ev.repeat || 'none';
    if (r === 'none') return d === ev.date;
    if (r === 'daily') return true;
    if (r === 'weekly') return dayDiff(ev.date, d) % 7 === 0;
    const [, sm, sd] = ev.date.split('-').map(Number), [y, m, dd] = d.split('-').map(Number);
    if (r === 'monthly') return dd === Math.min(sd, lastDay(y, m - 1));
    if (r === 'yearly') return m === sm && dd === Math.min(sd, lastDay(y, m - 1));
    return false;
  }

  const WD = { 'понеделник': 1, 'вторник': 2, 'сряда': 3, 'четвъртък': 4, 'петък': 5, 'събота': 6, 'неделя': 0,
    'пн': 1, 'вт': 2, 'ср': 3, 'чт': 4, 'пт': 5, 'сб': 6, 'нд': 0 };
  const MON = ['януари', 'февруари', 'март', 'април', 'май', 'юни', 'юли', 'август', 'септември', 'октомври', 'ноември', 'декември'];
  const monIdx = (w) => MON.findIndex((m) => m.startsWith(w.toLowerCase().slice(0, 3)));
  const L = '(?<![\\p{L}\\d])', R = '(?![\\p{L}\\d])';
  const okTime = (h, m) => h >= 0 && h < 24 && m >= 0 && m < 60;
  const tm = (h, m) => `${pad2(h)}:${pad2(m)}`;

  /** "Зъболекар @Галя петък 15:30" → { title, person, date, start, end, repeat, allDay } (полетата са null, ако ги няма). */
  function parseEvent(text, now = new Date()) {
    let s = ' ' + String(text) + ' ';
    const today = ymd(now);
    const out = { title: '', person: null, date: null, start: null, end: null, repeat: null, allDay: null };
    const cut = (re, fn) => { s = s.replace(re, (...a) => { const r = fn(...a); return r === false ? a[0] : ' '; }); };
    const P = { 'асен': 'a', 'галя': 'g', 'крисия': 'k', 'всички': 'all' };
    cut(/@(асен|галя|крисия|всички)/iu, (_, n) => { out.person = P[n.toLowerCase()]; });
    // повторение
    cut(new RegExp(`${L}вс(?:е|я)к(?:а|о|и)\\s+(година|седмица|месец|ден)${R}`, 'iu'), (_, w) => {
      out.repeat = { 'година': 'yearly', 'седмица': 'weekly', 'месец': 'monthly', 'ден': 'daily' }[w.toLowerCase()]; });
    cut(new RegExp(`${L}всеки\\s+(понеделник|вторник|четвъртък|петък)${R}|${L}всяка\\s+(сряда|събота|неделя)${R}`, 'iu'), (_, a, b) => {
      out.repeat = 'weekly'; const w = WD[(a || b).toLowerCase()]; out.date = nextWd(now, w); });
    // час: 15:30-16:15 / от 15:30 до 16:15 / 15:30 / 15ч / в 15
    cut(new RegExp(`${L}(?:от\\s+)?(\\d{1,2})[:.](\\d{2})\\s*(?:-|–|до)\\s*(\\d{1,2})[:.](\\d{2})${R}`, 'u'), (_, a, b, c, d) => {
      if (!okTime(+a, +b) || !okTime(+c, +d)) return false; out.start = tm(+a, +b); out.end = tm(+c, +d); });
    // дата: 18.12 / 18.12.2026 / 27 март
    cut(new RegExp(`${L}(?:на\\s+)?(\\d{1,2})\\.(\\d{1,2})(?:\\.(\\d{2,4}))?${R}`, 'u'), (_, d, m, y) => {
      if (+m < 1 || +m > 12 || +d < 1 || +d > 31) return false;
      if (!y && +m > 0 && +d < 24 && /^\d{2}$/.test(m) && +m > 12) return false;
      out.date = pickDate(now, +d, +m - 1, y ? (y.length === 2 ? 2000 + +y : +y) : null); });
    cut(new RegExp(`${L}(?:на\\s+)?(\\d{1,2})\\s+(януари|февруари|март|април|май|юни|юли|август|септември|октомври|ноември|декември|яну|фев|мар|апр|авг|сеп|окт|ное|дек)\\.?(?:\\s+(\\d{4}))?${R}`, 'iu'), (_, d, m, y) => {
      out.date = pickDate(now, +d, monIdx(m), y ? +y : null); });
    if (!out.start) {
      cut(new RegExp(`${L}(?:в|от|към|около)?\\s*(\\d{1,2})[:.](\\d{2})(?:\\s*ч(?:аса)?\\.?)?${R}`, 'iu'), (_, h, m) => {
        if (!okTime(+h, +m)) return false; out.start = tm(+h, +m); });
    }
    if (!out.start) {
      cut(new RegExp(`${L}(?:в|от|към|около)?\\s*(\\d{1,2})\\s*ч(?:аса|\\.)?${R}`, 'iu'), (_, h) => {
        if (!okTime(+h, 0)) return false; out.start = tm(+h, 0); });
    }
    // „в 5“ без минути: 1–7 се чете като следобед (17:00), както се казва на български
    if (!out.start) cut(new RegExp(`${L}в\\s+(\\d{1,2})${R}`, 'iu'), (_, h) => { if (!okTime(+h, 0)) return false; out.start = tm(+h >= 1 && +h <= 7 ? +h + 12 : +h, 0); });
    // ден: днес / утре / вдругиден / (в) петък
    cut(new RegExp(`${L}(днес|утре|вдругиден)${R}`, 'iu'), (_, w) => {
      out.date = addDays(today, { 'днес': 0, 'утре': 1, 'вдругиден': 2 }[w.toLowerCase()]); });
    cut(new RegExp(`${L}(?:в(?:ъв)?\\s+|този\\s+|тази\\s+|следващ(?:ия|ата)\\s+)?(понеделник|вторник|сряда|четвъртък|петък|събота|неделя)${R}`, 'iu'), (all, w) => {
      if (out.date) return false; out.date = nextWd(now, WD[w.toLowerCase()], /следващ/i.test(all)); });
    if (/рожден\s+ден|имен\s+ден|годишнина/iu.test(s)) { out.repeat = out.repeat || 'yearly'; if (!out.start) out.allDay = true; }
    out.title = s.replace(/\s+(в|на|от|до|за)\s*$/iu, ' ').replace(/\s+/g, ' ').trim().replace(/[,\-–]\s*$/, '').trim();
    if (out.title) out.title = out.title[0].toLocaleUpperCase('bg') + out.title.slice(1);
    return out;
  }
  function nextWd(now, w, skipWeek) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    let add = (w - d.getDay() + 7) % 7; if (skipWeek && add < 7) add += 7;
    d.setDate(d.getDate() + add); return ymd(d);
  }
  function pickDate(now, d, m, y) {
    if (m < 0) return null;
    let yy = y || now.getFullYear();
    const mk = (Y) => ymd(new Date(Y, m, Math.min(d, lastDay(Y, m))));
    let r = mk(yy);
    if (!y && r < ymd(now)) r = mk(yy + 1);
    return r;
  }

  const api = { pad2, ymd, parseYmd, addDays, dayDiff, orthodoxEaster, holidays, holidayOn, occursOn, parseEvent };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.VKCal = api;
})(typeof self !== 'undefined' ? self : this);

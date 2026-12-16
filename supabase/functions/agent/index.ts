// Вкъщи — MCP сървър за AI агенти (Blue Boy / Muse и др.). Supabase Edge Function "agent".
// Транспорт: MCP streamable HTTP (POST, JSON отговори, без сесия).
// Достъп: ключ в заглавка x-vk-key (или Authorization: Bearer). В базата се пази само SHA-256 отпечатъкът му.
import { createClient } from "npm:@supabase/supabase-js@2";

const URL_ = Deno.env.get("SUPABASE_URL")!, SRK = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const db = createClient(URL_, SRK);
const PEOPLE: Record<string, string> = { a: "Асен", g: "Галя", k: "Крисия", all: "Всички" };
const PERSON_IN = { type: "string", enum: ["a", "g", "k", "all"], description: "a=Асен, g=Галя, k=Крисия, all=всички" };

// ---------- време (Европа/София) ----------
function sofia(d = new Date()) {
  const s = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Sofia", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(d);
  const [date, time] = s.split(" "); return { date, time };
}
const dnum = (s: string) => Date.parse(s + "T00:00:00Z") / 864e5;
const addD = (s: string, n: number) => new Date((dnum(s) + n) * 864e5).toISOString().slice(0, 10);
const lastDay = (y: number, m: number) => new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
function occursOn(ev: { date: string; repeat?: string }, d: string) {
  if (!ev.date || d < ev.date) return false;
  const r = ev.repeat || "none";
  if (r === "none") return d === ev.date;
  if (r === "daily") return true;
  if (r === "weekly") return (dnum(d) - dnum(ev.date)) % 7 === 0;
  const [, sm, sd] = ev.date.split("-").map(Number), [y, m, dd] = d.split("-").map(Number);
  if (r === "monthly") return dd === Math.min(sd, lastDay(y, m - 1));
  if (r === "yearly") return m === sm && dd === Math.min(sd, lastDay(y, m - 1));
  return false;
}
const hm = (t: unknown) => (t ? String(t).slice(0, 5) : null);
const isDate = (s: unknown) => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s);
const isTime = (s: unknown) => typeof s === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(s);
const nowIso = () => new Date().toISOString();

// ---------- достъп ----------
async function sha256(s: string) {
  const b = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)));
  return Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
}
type Agent = { id: string; family: string; name: string; scope: "read" | "write" };
async function auth(req: Request): Promise<Agent | null> {
  const raw = req.headers.get("x-vk-key") || (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  if (!raw || !raw.startsWith("vk_") || raw.length < 30) return null;
  const { data } = await db.from("agent_keys").select("id, family, name, scope, revoked").eq("key_hash", await sha256(raw.trim())).maybeSingle();
  if (!data || data.revoked) return null;
  db.from("agent_keys").update({ last_used: nowIso() }).eq("id", data.id).then(() => {});
  return data as Agent;
}

// ---------- след запис: обнови отворените приложения и прати известие ----------
async function changed(family: string) {
  await fetch(`${URL_}/realtime/v1/api/broadcast`, {
    method: "POST", headers: { "Content-Type": "application/json", apikey: SRK, Authorization: `Bearer ${SRK}` },
    body: JSON.stringify({ messages: [{ topic: "vk-" + family.slice(0, 32), event: "chg", payload: {} }] }),
  }).catch(() => {});
}
function notify(family: string, table: string, id: string, by: string) {
  return fetch(`${URL_}/functions/v1/push`, { method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "assigned", table, family, id, by }) }).catch(() => {});
}

// ---------- инструменти ----------
type Tool = { name: string; write?: boolean; description: string; inputSchema: Record<string, unknown>; run: (a: Agent, x: any) => Promise<unknown> };
const obj = (properties: Record<string, unknown> = {}, required: string[] = []) => ({ type: "object", properties, required, additionalProperties: false });
const fail = (m: string) => { throw new Error(m); };

async function stores(fam: string) {
  const { data } = await db.from("stores").select("id, name, grp, ord, hidden").eq("family", fam);
  return (data || []).filter((s) => !s.hidden).sort((a, b) => (a.ord ?? 99) - (b.ord ?? 99));
}
function expand(evs: any[], from: string, to: string, who?: string) {
  const out: any[] = [];
  for (let d = from; d <= to; d = addD(d, 1)) {
    for (const e of evs) if ((!who || e.person === who || e.person === "all") && occursOn(e, d)) {
      out.push({ id: e.id, date: d, title: e.title, person: e.person, all_day: !!e.all_day, start_time: hm(e.start_time), end_time: hm(e.end_time),
        repeat: e.repeat, remind_min: e.remind_min });
    }
  }
  return out.sort((a, b) => (a.date + (a.all_day ? "" : a.start_time || "99")).localeCompare(b.date + (b.all_day ? "" : b.start_time || "99")));
}
const taskOut = (t: any) => ({ id: t.id, title: t.title, assignee: t.assignee, due_date: t.due_date, due_time: hm(t.due_time), repeat: t.repeat, done: t.done, created_by: t.created_by });

const TOOLS: Tool[] = [
  { name: "get_overview", description: "Обзор на деня за семейството: дата и час (София), задачи за днес и закъснели, събития днес и утре, пазарен списък по магазини, празник днес.",
    inputSchema: obj(), run: async (a) => {
      const n = sofia();
      const [{ data: tasks }, { data: evs }, { data: items }, st] = await Promise.all([
        db.from("tasks").select("*").eq("family", a.family).eq("done", false),
        db.from("events").select("*").eq("family", a.family).lte("date", addD(n.date, 1)),
        db.from("items").select("name, qty, store_id").eq("family", a.family).eq("done", false), stores(a.family)]);
      const byStore: Record<string, string[]> = {};
      for (const i of items || []) { const s = st.find((x) => x.id === i.store_id)?.name || i.store_id; (byStore[s] ||= []).push(i.qty ? `${i.name} (${i.qty})` : i.name); }
      return { now: n, people: PEOPLE,
        tasks_late_or_today: (tasks || []).filter((t) => t.due_date && t.due_date <= n.date).map(taskOut),
        tasks_open_count: tasks?.length || 0, events_today: expand(evs || [], n.date, n.date), events_tomorrow: expand(evs || [], addD(n.date, 1), addD(n.date, 1)),
        shopping: byStore };
    } },
  { name: "list_tasks", description: "Списък със задачи. status: open (по подразбиране), done или all. person: само за този човек (задачите за 'all' също се включват).",
    inputSchema: obj({ status: { type: "string", enum: ["open", "done", "all"] }, person: PERSON_IN }), run: async (a, x) => {
      let q = db.from("tasks").select("*").eq("family", a.family);
      if ((x.status || "open") !== "all") q = q.eq("done", x.status === "done");
      const { data } = await q;
      return (data || []).filter((t) => !x.person || x.person === "all" || t.assignee === x.person || t.assignee === "all").map(taskOut)
        .sort((p, q2) => String(p.due_date || "9999").localeCompare(String(q2.due_date || "9999")));
    } },
  { name: "list_events", description: "Събития от календара в период (с повторенията разгънати). from/to: YYYY-MM-DD, по подразбиране днес + 7 дни, най-много 62 дни.",
    inputSchema: obj({ from: { type: "string" }, to: { type: "string" }, person: PERSON_IN }), run: async (a, x) => {
      const n = sofia(); const from = isDate(x.from) ? x.from : n.date; let to = isDate(x.to) ? x.to : addD(from, 7);
      if (dnum(to) - dnum(from) > 62) to = addD(from, 62);
      const { data } = await db.from("events").select("*").eq("family", a.family).lte("date", to);
      return expand(data || [], from, to, x.person && x.person !== "all" ? x.person : undefined);
    } },
  { name: "list_shopping", description: "Какво има за купуване (некупените неща), по магазини. store: име или id на магазин, по желание.",
    inputSchema: obj({ store: { type: "string" } }), run: async (a, x) => {
      const st = await stores(a.family);
      const { data } = await db.from("items").select("id, name, qty, note, store_id, added_by").eq("family", a.family).eq("done", false);
      const want = x.store ? findStore(st, x.store)?.id : null;
      return (data || []).filter((i) => !want || i.store_id === want).map((i) => ({ ...i, store: st.find((s) => s.id === i.store_id)?.name || i.store_id }));
    } },
  { name: "list_stores", description: "Магазините на семейството (id, име, група).", inputSchema: obj(), run: async (a) => (await stores(a.family)).map(({ id, name, grp }) => ({ id, name, grp })) },

  { name: "add_task", write: true, description: "Добавя задача. assignee: a/g/k/all. due_date YYYY-MM-DD и due_time HH:MM по желание. repeat: none/daily/weekly/monthly. Човекът получава известие.",
    inputSchema: obj({ title: { type: "string" }, assignee: PERSON_IN, due_date: { type: "string" }, due_time: { type: "string" },
      repeat: { type: "string", enum: ["none", "daily", "weekly", "monthly"] }, remind: { type: "boolean" } }, ["title"]), run: async (a, x) => {
      const title = String(x.title || "").trim().slice(0, 140) || fail("title е задължително");
      const due_date = isDate(x.due_date) ? x.due_date : null, due_time = due_date && isTime(x.due_time) ? x.due_time : null;
      const t = { id: crypto.randomUUID(), family: a.family, title, assignee: PEOPLE[x.assignee] ? x.assignee : "all", created_by: a.name, created_at: nowIso(),
        due_date, due_time, remind: x.remind !== false, repeat: ["daily", "weekly", "monthly"].includes(x.repeat) ? x.repeat : "none", done: false, updated_at: nowIso() };
      const r = await db.from("tasks").insert(t); if (r.error) fail(r.error.message);
      await changed(a.family); await notify(a.family, "tasks", t.id, a.name); return taskOut(t);
    } },
  { name: "complete_task", write: true, description: "Отбелязва задача като свършена (по id от list_tasks).", inputSchema: obj({ id: { type: "string" } }, ["id"]), run: async (a, x) => {
      const r = await db.from("tasks").update({ done: true, done_by: a.name, done_at: nowIso(), updated_at: nowIso() }).eq("family", a.family).eq("id", x.id).select("*");
      if (!r.data?.length) fail("няма такава задача"); await changed(a.family); return taskOut(r.data[0]);
    } },
  { name: "add_event", write: true, description: "Добавя събитие в календара. date YYYY-MM-DD; start_time/end_time HH:MM или all_day=true; person a/g/k/all; repeat none/daily/weekly/monthly/yearly; remind_min 15/60/1440 или null.",
    inputSchema: obj({ title: { type: "string" }, date: { type: "string" }, start_time: { type: "string" }, end_time: { type: "string" }, all_day: { type: "boolean" },
      person: PERSON_IN, repeat: { type: "string", enum: ["none", "daily", "weekly", "monthly", "yearly"] }, remind_min: { type: ["integer", "null"] } }, ["title", "date"]), run: async (a, x) => {
      const title = String(x.title || "").trim().slice(0, 140) || fail("title е задължително");
      if (!isDate(x.date)) fail("date трябва да е YYYY-MM-DD");
      const all_day = !!x.all_day || !isTime(x.start_time);
      const e = { id: crypto.randomUUID(), family: a.family, title, person: PEOPLE[x.person] ? x.person : "all", date: x.date, all_day,
        start_time: all_day ? null : x.start_time, end_time: !all_day && isTime(x.end_time) && x.end_time > x.start_time ? x.end_time : null,
        remind_min: x.remind_min === null ? null : [15, 60, 1440].includes(x.remind_min) ? x.remind_min : 60,
        repeat: ["daily", "weekly", "monthly", "yearly"].includes(x.repeat) ? x.repeat : "none", created_by: a.name, created_at: nowIso(), updated_at: nowIso() };
      const r = await db.from("events").insert(e); if (r.error) fail(r.error.message);
      await changed(a.family); await notify(a.family, "events", e.id, a.name); return { ...e, family: undefined };
    } },
  { name: "add_shopping_item", write: true, description: "Добавя нещо в пазарния списък. store: име или id на магазин (виж list_stores); без него отива в първия магазин.",
    inputSchema: obj({ name: { type: "string" }, qty: { type: "string" }, store: { type: "string" } }, ["name"]), run: async (a, x) => {
      let name = String(x.name || "").trim().slice(0, 80) || fail("name е задължително"); name = name[0].toLocaleUpperCase("bg") + name.slice(1);
      const st = await stores(a.family);
      const s = x.store ? findStore(st, x.store) || fail(`няма магазин „${x.store}“. Има: ${st.map((z) => z.name).join(", ")}`) : st[0] || fail("няма магазини — отвори приложението веднъж");
      const it = { id: crypto.randomUUID(), family: a.family, name, qty: String(x.qty || "").slice(0, 20), note: "", store_id: s.id, added_by: a.name,
        created_at: nowIso(), done: false, updated_at: nowIso() };
      const r = await db.from("items").insert(it); if (r.error) fail(r.error.message);
      await changed(a.family); return { id: it.id, name, qty: it.qty, store: s.name };
    } },
  { name: "check_shopping_item", write: true, description: "Отбелязва нещо от пазарния списък като купено (по id).", inputSchema: obj({ id: { type: "string" } }, ["id"]), run: async (a, x) => {
      const r = await db.from("items").update({ done: true, done_by: a.name, done_at: nowIso(), updated_at: nowIso() }).eq("family", a.family).eq("id", x.id).select("id, name");
      if (!r.data?.length) fail("няма такова нещо в списъка"); await changed(a.family); return r.data[0];
    } },  { name: "list_notes", description: "Бележките на семейството (закачените първо). search: търси в заглавие и текст. Чеклист редовете започват с [ ] или [x].",
    inputSchema: obj({ search: { type: "string" } }), run: async (a, x) => {
      const { data } = await db.from("notes").select("id, title, body, color, pinned, created_by, updated_at").eq("family", a.family);
      const q = String(x.search || "").toLowerCase();
      return (data || []).filter((n) => !q || (n.title + "\n" + n.body).toLowerCase().includes(q))
        .sort((p, r) => Number(r.pinned) - Number(p.pinned) || String(r.updated_at).localeCompare(String(p.updated_at)));
    } },
  { name: "add_note", write: true, description: "Нова бележка на таблото. title и/или body. За чеклист всеки ред започва с \"[ ] \". color: yellow/pink/blue/green/orange/violet.",
    inputSchema: obj({ title: { type: "string" }, body: { type: "string" }, color: { type: "string", enum: ["yellow", "pink", "blue", "green", "orange", "violet"] }, pinned: { type: "boolean" } }), run: async (a, x) => {
      const title = String(x.title || "").trim().slice(0, 80), body = String(x.body || "").slice(0, 10000);
      if (!title && !body.trim()) fail("нужно е заглавие или текст");
      const n = { id: crypto.randomUUID(), family: a.family, title, body, color: ["yellow", "pink", "blue", "green", "orange", "violet"].includes(x.color) ? x.color : "yellow",
        pinned: !!x.pinned, created_by: a.name, created_at: nowIso(), updated_by: a.name, updated_at: nowIso() };
      const r = await db.from("notes").insert(n); if (r.error) fail(r.error.message);
      await changed(a.family); return { ...n, family: undefined };
    } },
  { name: "append_to_note", write: true, description: "Добавя текст в края на съществуваща бележка (по id). За нов ред в чеклист подай \"[ ] нещо\".",
    inputSchema: obj({ id: { type: "string" }, text: { type: "string" } }, ["id", "text"]), run: async (a, x) => {
      const { data: n } = await db.from("notes").select("body").eq("family", a.family).eq("id", x.id).maybeSingle();
      if (!n) fail("няма такава бележка");
      const body = (n!.body ? n!.body.replace(/\s+$/, "") + "\n" : "") + String(x.text || "").trim();
      const r = await db.from("notes").update({ body: body.slice(0, 10000), updated_by: a.name, updated_at: nowIso() }).eq("family", a.family).eq("id", x.id).select("id, title, body");
      if (r.error) fail(r.error.message); await changed(a.family); return r.data![0];
    } },
];
const TR: Record<string, string> = { а: "a", б: "b", в: "v", г: "g", д: "d", е: "e", ж: "zh", з: "z", и: "i", й: "y", к: "k", л: "l", м: "m", н: "n", о: "o", п: "p",
  р: "r", с: "s", т: "t", у: "u", ф: "f", х: "h", ц: "c", ч: "ch", ш: "sh", щ: "sht", ъ: "a", ь: "", ю: "yu", я: "ya" };
const norm = (s: string) => String(s).toLowerCase().trim().replace(/[а-я]/g, (c) => TR[c] ?? c).replace(/[^a-z0-9]/g, "").replace(/ll/g, "l").replace(/c/g, "k");
function findStore(st: any[], q: string) {
  const s = norm(q); if (!s) return undefined;
  return st.find((x) => x.id === String(q).trim()) || st.find((x) => norm(x.name) === s || norm(x.id) === s)
    || st.find((x) => norm(x.name).includes(s) || s.includes(norm(x.name)));
}

// ---------- MCP (JSON-RPC 2.0) ----------
const INSTRUCTIONS = "Семейното приложение „Вкъщи“ на Асен, Галя и Крисия (Русе). Хора: a=Асен, g=Галя, k=Крисия, all=всички. " +
  "Датите са YYYY-MM-DD, часовете HH:MM, по софийско време — виж get_overview за текущата дата. Пиши на български.";
async function rpc(agent: Agent, m: any) {
  const ok = (result: unknown) => ({ jsonrpc: "2.0", id: m.id, result });
  const err = (code: number, message: string) => ({ jsonrpc: "2.0", id: m.id ?? null, error: { code, message } });
  const tools = TOOLS.filter((t) => !t.write || agent.scope === "write");
  switch (m.method) {
    case "initialize":
      return ok({ protocolVersion: m.params?.protocolVersion || "2025-06-18", capabilities: { tools: { listChanged: false } },
        serverInfo: { name: "vkashti", title: "Вкъщи", version: "1.0.0" }, instructions: INSTRUCTIONS + (agent.scope === "read" ? " Този ключ е само за четене." : "") });
    case "ping": return ok({});
    case "tools/list": return ok({ tools: tools.map(({ name, description, inputSchema, write }) => ({ name, description, inputSchema, annotations: { readOnlyHint: !write } })) });
    case "tools/call": {
      const t = tools.find((x) => x.name === m.params?.name);
      if (!t) return err(-32602, TOOLS.some((x) => x.name === m.params?.name) ? "Ключът е само за четене" : "Няма такъв инструмент");
      try {
        const out = await t.run(agent, m.params?.arguments || {});
        return ok({ content: [{ type: "text", text: JSON.stringify(out) }] });
      } catch (e) { return ok({ content: [{ type: "text", text: "Грешка: " + (e as Error).message }], isError: true }); }
    }
    default: return m.id === undefined ? null : err(-32601, "Method not found");
  }
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("Вкъщи MCP: използвай POST (streamable HTTP)", { status: 405, headers: { Allow: "POST" } });
  const agent = await auth(req);
  if (!agent) return new Response(JSON.stringify({ jsonrpc: "2.0", id: null, error: { code: -32001, message: "Невалиден или спрян ключ (x-vk-key)" } }),
    { status: 401, headers: { "Content-Type": "application/json" } });
  let body: any; try { body = await req.json(); } catch { return Response.json({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } }, { status: 400 }); }
  const msgs = Array.isArray(body) ? body : [body];
  const out = (await Promise.all(msgs.map((m) => rpc(agent, m)))).filter(Boolean);
  if (!out.length) return new Response(null, { status: 202 });
  return Response.json(Array.isArray(body) ? out : out[0]);
});

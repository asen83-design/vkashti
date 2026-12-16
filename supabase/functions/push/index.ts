// Вкъщи — известия (Supabase Edge Function "push").
// Ключовете VAPID се създават от самата функция при първо пускане и стоят в push_config,
// до която приложението няма достъп. Никой ключ не се пише на ръка.
import webpush from "npm:web-push@3.6.7";
import { createClient } from "npm:@supabase/supabase-js@2";

const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "content-type, x-family, apikey, authorization",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
};
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...CORS, "Content-Type": "application/json" } });
const NAMES: Record<string, string> = { a: "Асен", g: "Галя", k: "Крисия" };
const DEFAULT_TIME = "09:00"; // напомняне за задача с дата, но без час

let vapid: { pub: string; priv: string } | null = null;
async function keys() {
  if (vapid) return vapid;
  let { data } = await db.from("push_config").select("public_key, private_key").eq("id", 1).maybeSingle();
  if (!data) {
    const k = webpush.generateVAPIDKeys();
    await db.from("push_config").upsert({ id: 1, public_key: k.publicKey, private_key: k.privateKey }, { onConflict: "id", ignoreDuplicates: true });
    ({ data } = await db.from("push_config").select("public_key, private_key").eq("id", 1).single());
  }
  vapid = { pub: data!.public_key, priv: data!.private_key };
  webpush.setVapidDetails("mailto:vkashti@users.noreply.github.com", vapid.pub, vapid.priv);
  return vapid;
}

/** Sofia local date/time, e.g. { date: "2026-12-16", time: "12:31" } */
export function sofiaNow(d = new Date()) {
  const s = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Sofia", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(d);
  const [date, time] = s.split(" ");
  return { date, time };
}
/** Should this task be reminded now? Returns "send", "skip" (too old: mark only) or "" (not yet). */
export function dueDecision(t: { due_date: string; due_time: string | null }, now: { date: string; time: string }) {
  const tm = (t.due_time || DEFAULT_TIME).slice(0, 5);
  const due = `${t.due_date} ${tm}`, cur = `${now.date} ${now.time}`;
  if (due > cur) return "";
  const ms = Date.parse(`${now.date}T${now.time}:00Z`) - Date.parse(`${t.due_date}T${tm}:00Z`);
  return ms > 24 * 3600e3 ? "skip" : "send";
}
const remindKey = (t: { due_date: string; due_time: string | null }) => `${t.due_date} ${(t.due_time || "").slice(0, 5)}`;

async function sendTo(family: string, who: string, payload: object, except?: string) {
  await keys();
  const { data: subs } = await db.from("push_subs").select("endpoint, person, sub").eq("family", family);
  let n = 0;
  for (const s of subs || []) {
    if (who !== "all" && s.person !== who) continue;
    if (except && s.person === except) continue;
    try { await webpush.sendNotification(s.sub, JSON.stringify(payload), { TTL: 6 * 3600 }); n++; }
    catch (e) {
      const code = (e as { statusCode?: number }).statusCode;
      if (code === 404 || code === 410) await db.from("push_subs").delete().eq("endpoint", s.endpoint);
      else console.error("push", code, (e as Error).message);
    }
  }
  return n;
}


// ---- календар ----
const lastDay = (y: number, m: number) => new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
const dnum = (s: string) => Date.parse(s + "T00:00:00Z") / 864e5;
const addD = (s: string, n: number) => new Date((dnum(s) + n) * 864e5).toISOString().slice(0, 10);
type Ev = { id: string; family: string; title: string; person: string; date: string; all_day: boolean; start_time: string | null; remind_min: number | null; repeat: string; reminded_for: string | null };
export function occursOn(ev: { date: string; repeat?: string }, d: string) {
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
/** Кога да се напомни за събитие на дата d: "YYYY-MM-DD HH:MM" (местно време). */
export function evRemindAt(e: { all_day: boolean; start_time: string | null; remind_min: number | null }, d: string) {
  const m = e.remind_min ?? 0;
  if (e.all_day || !e.start_time) {
    const day = m >= 1440 ? addD(d, -1) : d;
    return `${day} ${DEFAULT_TIME}`;
  }
  const [h, mi] = e.start_time.slice(0, 5).split(":").map(Number);
  const t = Date.parse(`${d}T00:00:00Z`) + (h * 60 + mi - m) * 6e4;
  return new Date(t).toISOString().slice(0, 16).replace("T", " ");
}
const mins = (s: string) => Date.parse(s.replace(" ", "T") + ":00Z") / 6e4;
async function dueEvents(now: { date: string; time: string }) {
  const tomorrow = addD(now.date, 1), cur = `${now.date} ${now.time}`;
  const { data: evs, error } = await db.from("events").select("id, family, title, person, date, all_day, start_time, remind_min, repeat, reminded_for")
    .not("remind_min", "is", null).lte("date", tomorrow);
  if (error) throw error;
  let sent = 0;
  for (const e of (evs || []) as Ev[]) {
    for (const d of [now.date, tomorrow]) {
      if (!occursOn(e, d) || e.reminded_for === d) continue;
      const at = evRemindAt(e, d);
      if (at > cur || mins(cur) - mins(at) > 120) continue;
      const { data: claimed } = await db.from("events").update({ reminded_for: d })
        .eq("family", e.family).eq("id", e.id).or(`reminded_for.is.null,reminded_for.neq.${d}`).select("id");
      if (!claimed?.length) continue;
      const when = (d === now.date ? "днес" : "утре") + (e.all_day || !e.start_time ? "" : " " + e.start_time.slice(0, 5));
      sent += await sendTo(e.family, e.person || "all", { title: "Напомняне", body: `${e.title} · ${when}`, tag: `${e.id}-${d}`, url: "./#cal" });
    }
  }
  return { sent, checked: evs?.length || 0 };
}

async function due() {
  const now = sofiaNow();
  const { data: tasks, error } = await db.from("tasks").select("id, family, title, assignee, due_date, due_time, reminded_for")
    .eq("remind", true).eq("done", false).not("due_date", "is", null).lte("due_date", now.date);
  if (error) throw error;
  let sent = 0;
  for (const t of tasks || []) {
    const key = remindKey(t);
    if (t.reminded_for === key) continue;
    const d = dueDecision(t, now);
    if (!d) continue;
    // claim first so two runs never send twice
    const { data: claimed } = await db.from("tasks").update({ reminded_for: key })
      .eq("family", t.family).eq("id", t.id).or(`reminded_for.is.null,reminded_for.neq.${key}`).select("id");
    if (!claimed?.length || d === "skip") continue;
    sent += await sendTo(t.family, t.assignee || "all", {
      title: "Напомняне", body: t.title + (t.due_time ? ` · ${t.due_time.slice(0, 5)}` : ""), tag: t.id, url: "./#tasks",
    });
  }
  const ev = await dueEvents(now);
  return { sent: sent + ev.sent, checked: tasks?.length || 0, events: ev, now };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: CORS });
  try {
    if (req.method === "GET") return json({ key: (await keys()).pub });
    const b = await req.json().catch(() => ({}));
    if (b.action === "due") return json(await due());
    if (b.action === "assigned" || b.action === "test") {
      const family = String(b.family || ""), id = String(b.id || ""), by = String(b.by || "");
      if (family.length < 20) return json({ error: "family" }, 400);
      if (b.action === "test") return json({ sent: await sendTo(family, by, { title: "Вкъщи", body: "Известията работят ✓", tag: "test", url: "./#home" }) });
      if (b.table === "events") {
        const { data: e } = await db.from("events").select("title, person, date, start_time, all_day").eq("family", family).eq("id", id).maybeSingle();
        if (!e || e.person === by) return json({ sent: 0 });
        const [, m, d] = String(e.date).split("-").map(Number);
        const when = `${d}.${String(m).padStart(2, "0")}` + (e.all_day || !e.start_time ? "" : ` ${String(e.start_time).slice(0, 5)}`);
        return json({ sent: await sendTo(family, e.person || "all", { title: `Ново събитие от ${NAMES[by] || by.slice(0, 30) || "семейството"}`, body: `${e.title} · ${when}`, tag: id, url: "./#cal" }, by) });
      }
      const { data: t } = await db.from("tasks").select("title, assignee, created_by").eq("family", family).eq("id", id).maybeSingle();
      if (!t || t.assignee === by) return json({ sent: 0 });
      return json({ sent: await sendTo(family, t.assignee || "all", {
        title: `Нова задача от ${NAMES[by] || by.slice(0, 30) || "семейството"}`, body: t.title, tag: id, url: "./#tasks",
      }, by) });
    }
    return json({ error: "action" }, 400);
  } catch (e) { console.error(e); return json({ error: String((e as Error).message || e) }, 500); }
});

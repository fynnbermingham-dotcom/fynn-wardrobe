// Everything the app remembers, and the sums on top of it. No page code here, so it can be tested on its own.
import { TIERS, tierOf, place } from "../tiers/logic.js";

export const LOG_KEY = "fynn-wear-v1";
export const emptyLog = () => ({ v: 1, days: {}, outfits: [], gone: [], paid: {}, before: {}, placed: [], wraps: [], backup: null });

/* ---------- dates: always local YYYY-MM-DD, never UTC ---------- */
const two = (n) => String(n).padStart(2, "0");
export const dateKey = (d) => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
/** Until four in the morning you are still logging the evening before. */
export function today(now = new Date()) {
  return dateKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() - (now.getHours() < 4 ? 1 : 0)));
}
export const toDate = (key) => { const [y, m, d] = key.split("-").map(Number); return new Date(y, m - 1, d); };
export function shift(key, days) { const d = toDate(key); d.setDate(d.getDate() + days); return dateKey(d); }
const isKey = (k) => /^\d{4}-\d\d-\d\d$/.test(k) && dateKey(toDate(k)) === k;

/* ---------- the log: a day is a set of items, so nothing counts twice ---------- */
export const worn = (log, day) => log.days[day] ?? [];
export function setDay(log, day, ids) {
  const days = { ...log.days }, list = [...new Set(ids)];
  if (list.length) days[day] = list; else delete days[day];
  return { ...log, days };
}
export const add = (log, day, ids) => setDay(log, day, [...worn(log, day), ...ids]);
export const drop = (log, day, id) => setDay(log, day, worn(log, day).filter((x) => x !== id));

export const loggedDays = (log) => Object.keys(log.days).sort();
/** id -> the days it was worn, oldest first */
export function wears(log) {
  const out = new Map();
  for (const day of loggedDays(log)) for (const id of log.days[day]) out.set(id, [...(out.get(id) ?? []), day]);
  return out;
}
/** How many logged days went by since the last wear. Days without a log are unknown, so they do not count. */
export function daysOff(log, id, w = wears(log)) {
  const last = w.get(id)?.at(-1);
  return loggedDays(log).filter((d) => !last || d > last).length;
}

/* ---------- cost per wear: what was paid, in cents, over every wear ---------- */
/** "89,95", "€ 89.95", "1.250" or "90,-" to cents. Empty gives null, anything unreadable gives NaN. */
export function parsePrice(text) {
  const t = String(text).replace(/[€\s]/g, "").replace(/[.,]-+$/, "");
  if (!t) return null;
  const m = /^(\d+|\d{1,3}(?:([.,])\d{3})(?:\2\d{3})*)(?:([.,])(\d{1,2}))?$/.exec(t);
  if (!m || (m[2] && m[2] === m[3])) return NaN;
  const cents = Number(m[1].replace(/[.,]/g, "")) * 100 + Number((m[4] ?? "").padEnd(2, "0"));
  return cents <= MAX_PAID ? cents : NaN;
}
/** A rough count of wears from before the app. Empty gives 0, anything unreadable gives NaN. */
export function parseBefore(text) { const t = String(text).trim(); return !t ? 0 : /^\d{1,4}$/.test(t) ? Number(t) : NaN; }
const MAX_PAID = 10000000;
const okPaid = (n) => Number.isInteger(n) && n >= 0 && n <= MAX_PAID;
const okBefore = (n) => Number.isInteger(n) && n > 0 && n <= 9999;
export function setCost(log, id, paid, before) {
  const next = { ...log, paid: { ...log.paid }, before: { ...log.before } };
  if (okPaid(paid)) next.paid[id] = paid; else delete next.paid[id];
  if (okBefore(before)) next.before[id] = before; else delete next.before[id];
  return next;
}
/** `each` is null while there is nothing to divide: no price, or no wears. */
export function cost(log, id, w = wears(log)) {
  const paid = log.paid[id] ?? null, before = log.before[id] ?? 0, total = before + (w.get(id)?.length ?? 0);
  return { paid, before, total, each: paid === null || !total ? null : paid / total };
}
/** Cheapest per wear first, then what was never worn, then what has no price. `dear` turns the priced ones round. */
export function byCost(log, dear = false, w = wears(log)) {
  return (a, b) => {
    const x = cost(log, a.id, w), y = cost(log, b.id, w);
    if (x.paid === null || y.paid === null) return (x.paid === null) - (y.paid === null);
    return ((x.each === null) - (y.each === null) || (x.each ?? x.paid) - (y.each ?? y.paid)) * (dear ? -1 : 1);
  };
}

/* ---------- outfits ---------- */
export const sameSet = (a, b) => a.length === b.length && a.every((x) => b.includes(x));
export function saveOutfit(log, items) {
  if (!items.length || log.outfits.some((o) => sameSet(o, items))) return log;
  return { ...log, outfits: [[...items], ...log.outfits] };
}
export const dropOutfit = (log, items) => ({ ...log, outfits: log.outfits.filter((o) => !sameSet(o, items)) });

/* ---------- where the tier and the wears disagree ---------- */
export const NEED_DAYS = 14;
export function seasonOf(day) { const m = toDate(day).getMonth(); return m >= 10 || m <= 2 ? "cold" : m >= 5 && m <= 7 ? "warm" : "mild"; }
/** First day of the season that `day` is in */
export function seasonStart(day) {
  const d = toDate(day), season = seasonOf(day);
  d.setDate(1);
  while (seasonOf(dateKey(new Date(d.getFullYear(), d.getMonth() - 1, 1))) === season) d.setMonth(d.getMonth() - 1);
  return dateKey(d);
}
export function inSeason(tag, season) { return season === "cold" ? !tag.summer : season === "warm" ? tag.w < 3 : true; }
/** Loved but left hanging, or low-ranked but worn all the time. Judged on this season's logged days only. */
export function disagreements(log, tiers, items, tags, day) {
  const season = seasonOf(day), from = seasonStart(day);
  const days = loggedDays(log).filter((d) => d >= from && d <= day);
  if (days.length < NEED_DAYS) return { ready: false, have: days.length, loved: [], workhorses: [] };
  const n = (id) => days.filter((d) => log.days[d].includes(id)).length;
  const here = items.filter((i) => !log.gone.includes(i.id) && inSeason(tags.get(i.id), season));
  const loved = here.filter((i) => ["S", "A"].includes(tierOf(tiers, i.id)) && n(i.id) === 0)
    .sort((a, b) => TIERS.indexOf(tierOf(tiers, a.id)) - TIERS.indexOf(tierOf(tiers, b.id)));
  const workhorses = here.filter((i) => {
    if (!["C", "D", "E", "F"].includes(tierOf(tiers, i.id)) || n(i.id) < 3) return false;
    const peers = here.filter((x) => x.type === i.type), beaten = peers.filter((x) => n(x.id) < n(i.id)).length;
    return beaten >= peers.length * 0.7;
  }).sort((a, b) => n(b.id) - n(a.id));
  return { ready: true, have: days.length, loved, workhorses, count: n };
}

/** Put items that were added to the app later in their first tier, once. A tier someone already chose stays. */
export function arrive(log, tiers, added) {
  const fresh = Object.keys(added).map(Number).filter((id) => !log.placed.includes(id));
  if (!fresh.length) return { log, tiers };
  for (const id of fresh) if (!tierOf(tiers, id)) tiers = place(tiers, id, added[id]);
  return { log: { ...log, placed: [...log.placed, ...fresh] }, tiers };
}

/* ---------- reading, backup and restore ---------- */
const idList = (x, known) => (Array.isArray(x) ? [...new Set(x)].filter((id) => known.has(id)) : []);
export function cleanLog(raw, knownIds) {
  if (!raw || typeof raw !== "object" || !raw.days || typeof raw.days !== "object" || Array.isArray(raw.days)) throw new Error("Not a wear log");
  const known = new Set(knownIds), out = emptyLog();
  for (const [k, v] of Object.entries(raw.days)) { const list = idList(v, known); if (isKey(k) && list.length) out.days[k] = list; }
  out.outfits = (Array.isArray(raw.outfits) ? raw.outfits : []).map((o) => idList(o, known)).filter((o) => o.length);
  out.gone = idList(raw.gone, known);
  out.placed = idList(raw.placed, known);
  out.wraps = (Array.isArray(raw.wraps) ? [...new Set(raw.wraps)] : []).filter((id) => typeof id === "string" && /^\d{4}(-(\d\d|H[12]|winter|spring|summer|autumn))?$/.test(id));
  for (const [key, ok] of [["paid", okPaid], ["before", okBefore]]) for (const [k, n] of Object.entries(raw[key] ?? {})) if (known.has(Number(k)) && ok(n)) out[key][k] = n;
  if (raw.backup && isKey(raw.backup.day) && Number.isInteger(raw.backup.logged)) out.backup = { day: raw.backup.day, logged: raw.backup.logged, priced: Number.isInteger(raw.backup.priced) ? raw.backup.priced : 0 };
  return out;
}
export const markBackup = (log, day) => ({ ...log, backup: { day, logged: loggedDays(log).length, priced: costed(log) } });
const costed = (log) => new Set([...Object.keys(log.paid), ...Object.keys(log.before)]).size;
export function backupText(log, tiers) { return JSON.stringify({ app: "worn-in", v: 1, log, tiers }, null, 1); }
/** Days and prices on this phone always win; the backup only fills in what is missing. */
export function mergeLog(phone, copy) {
  const used = loggedDays(phone).length || phone.gone.length; // an old copy must not take away what was put back here
  let out = { ...phone, days: { ...copy.days, ...phone.days }, gone: used ? phone.gone : copy.gone, paid: { ...copy.paid, ...phone.paid }, before: { ...copy.before, ...phone.before }, wraps: [...new Set([...phone.wraps, ...copy.wraps])], backup: phone.backup ?? copy.backup };
  for (const o of [...copy.outfits].reverse()) if (!out.outfits.some((x) => sameSet(x, o))) out = { ...out, outfits: [...out.outfits, o] };
  return out;
}
export const backupDue = (log) => loggedDays(log).length - (log.backup?.logged ?? 0) >= NEED_DAYS || costed(log) - (log.backup?.priced ?? 0) >= 10;

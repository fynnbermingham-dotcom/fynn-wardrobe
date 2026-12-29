// Worn In Wrapped: which periods are over, and what was worn in them. No page code here, so it can be tested on its own.
import { TIERS, tierOf } from "../tiers/logic.js";
import * as S from "./store.js";
import { slotOf } from "./outfit.js";

/** Fewer logged days than this say too little, so that Wrapped is skipped. */
export const NEED = { month: 7, season: 14, half: 30, year: 30 };
const SEASONS = ["winter", "spring", "summer", "autumn"]; // winter is December to February
const SIZE = ["month", "season", "half", "year"];
const cap = (t) => t[0].toUpperCase() + t.slice(1);
const span = (y, m, n) => ({ from: S.dateKey(new Date(y, m, 1)), to: S.dateKey(new Date(y, m + n, 0)) });

/** The four periods a day falls in, smallest first. */
export function periodsOf(day) {
  const d = S.toDate(day), y = d.getFullYear(), m = d.getMonth();
  const s = Math.floor(((m + 1) % 12) / 3), sy = m === 11 ? y + 1 : y, half = m < 6 ? 1 : 2; // December belongs to next year's winter
  return [
    { id: day.slice(0, 7), kind: "month", name: d.toLocaleDateString("en-GB", { month: "long", year: "numeric" }), ...span(y, m, 1) },
    { id: `${sy}-${SEASONS[s]}`, kind: "season", name: `${cap(SEASONS[s])} ${s ? sy : `${sy - 1}/${String(sy).slice(2)}`}`, ...span(sy, s * 3 - 1, 3) },
    { id: `${y}-H${half}`, kind: "half", name: `${half === 1 ? "First" : "Second"} half of ${y}`, ...span(y, half * 6 - 6, 6) },
    { id: `${y}`, kind: "year", name: `${y}`, ...span(y, 0, 12) },
  ];
}
export const daysIn = (log, p) => S.loggedDays(log).filter((d) => d >= p.from && d <= p.to);

/** Every finished period with enough in it, newest first; when several end together the longest leads. */
export function ready(log, now) {
  const all = new Map();
  for (const d of S.loggedDays(log)) for (const p of periodsOf(d)) {
    const got = all.get(p.id) ?? { ...p, days: 0 };
    got.days++; all.set(p.id, got);
  }
  return [...all.values()].filter((p) => p.to < now && p.days >= NEED[p.kind])
    .sort((a, b) => b.to.localeCompare(a.to) || SIZE.indexOf(b.kind) - SIZE.indexOf(a.kind));
}
/** The ones still running today, with how far along they are. */
export const running = (log, now) => periodsOf(now).map((p) => ({ ...p, days: daysIn(log, p).length, need: NEED[p.kind], opens: S.shift(p.to, 1) }));
/** Not opened yet. An old one, such as from a loaded backup, stays in the list without a banner. */
export const unseen = (log, now) => ready(log, now).filter((p) => !(log.wraps ?? []).includes(p.id) && p.to >= S.shift(now, -45));

/** Everything the screens show about one period. */
export function sum(log, tiers, items, tags, p) {
  const days = daysIn(log, p), byId = new Map(items.map((i) => [i.id, i])), count = new Map();
  for (const d of days) for (const id of log.days[d]) count.set(id, (count.get(id) ?? 0) + 1);
  const rank = new Map(TIERS.flatMap((t) => tiers.tiers[t]).map((id, n) => [id, n])), r = (id) => rank.get(id) ?? 999;
  // the same number of wears: the one you rank higher goes first
  const most = [...count].map(([id, n]) => ({ item: byId.get(id), n })).sort((a, b) => b.n - a.n || r(a.item.id) - r(b.item.id));
  const winners = [];
  for (const x of most) if (!winners.some((w) => w.item.type === x.item.type)) winners.push(x);

  const seasons = new Set();
  for (let d = p.from; d <= p.to; d = S.shift(d, 27)) seasons.add(S.seasonOf(d));
  seasons.add(S.seasonOf(p.to));
  const loved = items.filter((i) => ["S", "A"].includes(tierOf(tiers, i.id)) && !log.gone.includes(i.id) && [...seasons].some((s) => S.inSeason(tags.get(i.id), s)));

  // prices divided by the wears up to the end of this period, so an old Wrapped keeps its number
  const w = S.wears({ ...log, days: Object.fromEntries(Object.entries(log.days).filter(([d]) => d <= p.to)) });
  const value = most.filter((x) => log.paid[x.item.id] > 0).map((x) => ({ ...x, ...S.cost(log, x.item.id, w) })).sort((a, b) => a.each - b.each);
  return {
    days, all: Math.round((S.toDate(p.to) - S.toDate(p.from)) / 864e5) + 1, wears: most.reduce((s, x) => s + x.n, 0), different: most.length,
    top: most.slice(0, 5), winners, outfit: repeated(log, days, byId, r),
    loved: loved.length, unworn: loved.filter((i) => !count.has(i.id)).sort((a, b) => r(a.id) - r(b.id)), value: value[0] ?? null,
  };
}

/** The outfit worn on most days. Coats, hats and scarves are left out: another coat does not make it another outfit.
    When no outfit came back, the two pieces that went together most often. */
function repeated(log, days, byId, r) {
  const core = days.map((d) => log.days[d].filter((id) => !["outer", "hat", "scarf"].includes(slotOf(byId.get(id)))).sort((a, b) => a - b));
  const best = (sets) => {
    const n = new Map();
    for (const s of sets) n.set(s.join(), (n.get(s.join()) ?? 0) + 1);
    const total = (k) => k.split(",").reduce((s, id) => s + r(Number(id)), 0);
    const top = [...n].sort((a, b) => b[1] - a[1] || b[0].split(",").length - a[0].split(",").length || total(a[0]) - total(b[0]))[0];
    return top && top[1] > 1 ? { items: top[0].split(",").map((id) => byId.get(Number(id))), n: top[1] } : null;
  };
  const whole = best(core.filter((s) => s.length > 1));
  if (whole) return { ...whole, pair: false };
  const pair = best(core.flatMap((s) => s.flatMap((a, i) => s.slice(i + 1).map((b) => [a, b]))));
  return pair && { ...pair, pair: true };
}

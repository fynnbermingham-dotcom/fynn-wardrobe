// Outfit maker. Warmth and dressiness are hard rules; colour, tier and "not worn lately" only decide between what is left.
import { tierOf } from "../tiers/logic.js";
import { daysOff, wears, loggedDays } from "./store.js";

export const OCCASIONS = [["casual", "Casual"], ["neat", "Smart casual"], ["smart", "Smart"], ["sport", "Sport"]];
export const SLOTS = ["hat", "scarf", "outer", "mid", "base", "bottom", "shoes"];
const SLOT_OF = { tops: "base", shirts: "base", sweats: "mid", knits: "mid", trousers: "bottom", shorts: "bottom", jackets: "outer", shoes: "shoes", hats: "hat", scarves: "scarf" };
export const slotOf = (item) => SLOT_OF[item.type];
const LOUD = new Set(["pink", "red", "coral", "yellow", "green", "blue", "burgundy"]);
const LIKE = { S: 3, A: 2.5, B: 2, C: 1, D: 0.3, E: -1 };

/** Which layers this temperature asks for. */
export function layers(t) {
  if (t >= 23) return ["base", "bottom", "shoes"];
  if (t >= 18) return ["base", "bottom", "shoes", "outer"];
  if (t >= 13) return ["base", "bottom", "shoes", "mid"];
  if (t >= 5) return ["base", "bottom", "shoes", "mid", "outer"];
  return ["base", "bottom", "shoes", "mid", "outer", "hat", "scarf"];
}
function warmEnough(slot, item, tag, t, occasion) {
  switch (slot) {
    case "base": return t >= 18 ? tag.w === 1 : true;
    case "mid": return t >= 10 ? tag.w === 2 : true;
    case "outer": return occasion === "sport" && tag.sport ? true : t >= 13 ? tag.w === 1 : t >= 10 ? tag.w < 3 : tag.w >= 2;
    case "bottom": return occasion === "smart" ? item.type === "trousers" && (t >= 18 || !tag.summer) : t >= 23 ? tag.w === 1 : item.type === "trousers" && (t >= 18 || !tag.summer);
    case "hat": case "scarf": return tag.w === 3;
    case "shoes": return t >= 18 || !tag.summer;
    default: return true;
  }
}
function dressed(slot, item, tag, occasion) {
  if (occasion === "sport") return slot === "bottom" ? tag.sport || item.type === "shorts" : slot === "base" ? tag.sport : slot === "mid" ? item.type === "sweats" : slot === "scarf" ? true : tag.sport;
  if (occasion === "casual") return tag.d <= 3 || slot === "outer" || slot === "hat";
  if (occasion === "neat") return tag.d >= (slot === "shoes" || (slot === "bottom" && item.type !== "shorts") ? 3 : 2) && !(slot === "mid" && tag.pattern && item.type === "sweats");
  return tag.d >= 3 && (slot !== "base" || tag.collar) && item.type !== "sweats";
}
export function choices(slot, { items, tags, tiers, log, temp, occasion }) {
  const fit = (strict) => items.filter((i) => {
    const tag = tags.get(i.id);
    return slotOf(i) === slot && !tag.tie && !log.gone.includes(i.id) && tierOf(tiers, i.id) !== "F" && warmEnough(slot, i, tag, temp, occasion) && (!strict || dressed(slot, i, tag, occasion));
  });
  // Warmth never gives way. If nothing warm enough is dressy or sporty enough, say so instead (see notes).
  const strict = fit(true);
  return strict.length ? { list: strict, bent: false } : { list: fit(false), bent: true };
}
const seen = (combo, tags) => combo.filter((i) => {
  if (slotOf(i) !== "base") return true;
  const mid = combo.find((x) => slotOf(x) === "mid");
  return !mid || tags.get(mid.id).zip || tags.get(i.id).collar;
});
export function clash(combo, tags) {
  const show = seen(combo, tags).map((i) => tags.get(i.id));
  return { loud: [...new Set(show.map((t) => t.c).filter((c) => LOUD.has(c)))], patterns: show.filter((t) => t.pattern).length };
}
function score(combo, ctx, w, total, last) {
  const { tags, tiers, log } = ctx, { loud, patterns } = clash(combo, tags);
  let s = -4 * Math.max(0, loud.length - 1) - 4 * Math.max(0, patterns - 1) + (loud.length === 1 ? 0.6 : 0);
  for (const i of combo) {
    s += (LIKE[tierOf(tiers, i.id)] ?? 1.5) / combo.length * 2;
    if (total) s += 0.5 * Math.min(1, daysOff(log, i.id, w) / 14);
    if (last.includes(i.id) && !["shoes", "outer", "hat", "scarf"].includes(slotOf(i))) s -= 1.5;
  }
  const get = (slot) => combo.find((i) => slotOf(i) === slot);
  const top = get("mid") ?? get("base"), bottom = get("bottom");
  if (top && bottom && tags.get(top.id).c === tags.get(bottom.id).c) s -= 1.2;
  return s;
}
/** `keep` holds pieces that must stay; `not` is the outfit on screen, so "Another one" really changes something. */
export function make(ctx, { keep = [], not = [], random = Math.random } = {}) {
  const w = wears(ctx.log), days = loggedDays(ctx.log), last = days.length ? ctx.log.days[days.at(-1)] : [];
  const slots = SLOTS.filter((s) => layers(ctx.temp).includes(s) || keep.some((i) => slotOf(i) === s));
  const pools = [];
  let bent = false;
  for (const slot of slots) {
    const kept = keep.find((i) => slotOf(i) === slot);
    const got = kept ? { list: [kept], bent: false } : choices(slot, ctx);
    if (!got.list.length) continue;
    if (got.bent) bent = true;
    pools.push(got.list);
  }
  const pool = [];
  for (let n = 0; n < 500; n++) {
    const combo = pools.map((p) => p[Math.floor(random() * p.length)]);
    pool.push({ combo, s: score(combo, ctx, w, days.length, last) - combo.filter((i) => not.includes(i.id) && !keep.includes(i)).length * 0.8 });
  }
  pool.sort((a, b) => b.s - a.s);
  const best = pool.slice(0, 8), pick = best[Math.floor(random() * best.length)].combo;
  return { items: pick, bent };
}
/** Plain reasons, each one checked against the outfit itself. */
export function reasons(combo, ctx, bent) {
  const out = [], { loud, patterns } = clash(combo, ctx.tags), w = wears(ctx.log), total = loggedDays(ctx.log).length;
  if (bent) out.push(`You own nothing ${ctx.occasion === "sport" ? "sporty" : "dressy"} enough in every layer for this temperature, so warmth came first.`);
  const one = loud.length === 1 && seen(combo, ctx.tags).filter((i) => ctx.tags.get(i.id).c === loud[0]);
  if (one && one.length === 1) out.push(`The only bright colour comes from the ${one[0].name}.`);
  else if (!loud.length) out.push(patterns === 1 ? "Quiet colours around one pattern." : "Quiet colours that go with each other.");
  const best = combo.filter((i) => tierOf(ctx.tiers, i.id) === "S").length;
  if (best) out.push(`${best} of the ${combo.length} pieces ${best === 1 ? "is" : "are"} in your S tier.`);
  const idle = combo.map((i) => [i, daysOff(ctx.log, i.id, w)]).sort((a, b) => b[1] - a[1])[0];
  if (total >= 7 && idle[1] >= 7) out.push(`${idle[0].name} has been off for ${idle[1]} logged days.`);
  return out;
}

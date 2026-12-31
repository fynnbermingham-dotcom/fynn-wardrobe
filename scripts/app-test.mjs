import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import * as S from "../public/app/store.js";
import * as W from "../public/app/wrapped.js";
import * as O from "../public/app/outfit.js";
import { TAGS } from "../public/app/tags.js";
import { SEED, ADDED } from "../public/app/seed.js";
import { ITEMS } from "../public/tiers/items.js";
import { parse, tierOf, countRanked, place, remove } from "../public/tiers/logic.js";

const ids = ITEMS.map((i) => i.id), by = (id) => ITEMS.find((i) => i.id === id);
const tiers = parse(JSON.stringify(SEED), ids);
assert.equal(countRanked(tiers, ITEMS), 97);
assert.equal(TAGS.size, 102);
// later items get their first tier once, and never move after that
const met = S.arrive(S.emptyLog(), tiers, ADDED);
assert.equal(countRanked(met.tiers, ITEMS), 97 + Object.keys(ADDED).length); assert.equal(tierOf(met.tiers, 98), "A");
assert.equal(tierOf(S.arrive(met.log, remove(met.tiers, 98), ADDED).tiers, 98), null);
assert.equal(tierOf(S.arrive(S.emptyLog(), place(tiers, 98, "S"), ADDED).tiers, 98), "S");
assert.deepEqual(S.cleanLog(JSON.parse(JSON.stringify(met.log)), ids), met.log);
for (const id of ids) { const t = TAGS.get(id); assert(t && t.w >= 1 && t.w <= 3 && t.d >= 1 && t.d <= 4 && /^[a-z]+$/.test(t.c), `tag ${id}`); }

// dates are local; the small hours belong to the evening before
assert.equal(S.today(new Date(2026, 11, 29, 23, 59)), "2026-12-29");
assert.equal(S.today(new Date(2026, 11, 30, 3, 59)), "2026-12-29");
assert.equal(S.today(new Date(2026, 11, 30, 4, 0)), "2026-12-30");
assert.equal(S.today(new Date(2027, 0, 1, 1)), "2026-12-31");
assert.equal(S.shift("2027-03-28", 1), "2027-03-29");
assert.equal(S.shift("2027-01-01", -1), "2026-12-31");

// a day is a set
let log = S.add(S.emptyLog(), "2026-12-29", [1, 4]);
log = S.add(log, "2026-12-29", [4, 82]);
assert.deepEqual(log.days["2026-12-29"], [1, 4, 82]);
log = S.add(log, "2026-12-30", [4]);
assert.equal(S.wears(log).get(4).length, 2);
assert.equal(S.daysOff(log, 1), 1); assert.equal(S.daysOff(log, 4), 0); assert.equal(S.daysOff(log, 50), 2);
log = S.drop(log, "2026-12-30", 4);
assert.deepEqual(S.loggedDays(log), ["2026-12-29"]);

// outfits: same pieces in another order are the same outfit
let o = S.saveOutfit(S.saveOutfit(log, [1, 4]), [4, 1]);
assert.equal(o.outfits.length, 1);
assert.equal(S.dropOutfit(o, [4, 1]).outfits.length, 0);

// backup: comes back whole, phone days win, junk is dropped or refused
const phone = S.add(S.emptyLog(), "2026-12-29", [1]);
const copy = S.saveOutfit(S.add(S.add(S.emptyLog(), "2026-12-29", [2]), "2026-12-20", [3]), [3, 4]);
const back = JSON.parse(S.backupText(copy, tiers));
assert.deepEqual(S.cleanLog(back.log, ids), copy);
const both = S.mergeLog(phone, copy);
assert.deepEqual(both.days, { "2026-12-20": [3], "2026-12-29": [1] });
assert.deepEqual(both.outfits, [[3, 4]]);
assert.deepEqual(S.cleanLog({ days: { "2026-02-31": [1], x: [1], "2026-02-01": [1, 1, 999, "2"] } }, ids).days, { "2026-02-01": [1] });
for (const bad of [null, [], {}, { days: [] }, { days: 3 }]) assert.throws(() => S.cleanLog(bad, ids));

// cost per wear: prices as people type them, wears from before the app, and nothing to divide by
for (const [text, cents] of [["89,95", 8995], ["€ 89.95", 8995], ["1.250", 125000], ["1.250,50", 125050], ["1,250.5", 125050], ["90,-", 9000], ["0", 0], ["", null], ["  ", null], ["1250", 125000]]) assert.equal(S.parsePrice(text), cents, text);
for (const bad of ["abc", "-5", "12,345,6,7", "1.2.3", "9,9999", "99999999"]) assert(Number.isNaN(S.parsePrice(bad)), bad);
assert.equal(S.parseBefore(""), 0); assert.equal(S.parseBefore(" 40 "), 40); assert(Number.isNaN(S.parseBefore("4.5")));
let m = S.setCost(S.add(S.add(S.emptyLog(), "2026-12-28", [71]), "2026-12-29", [71, 4]), 71, 10000, 48);
assert.deepEqual(S.cost(m, 71), { paid: 10000, before: 48, total: 50, each: 200 });
assert.equal(S.cost(m, 4).each, null);
m = S.setCost(S.setCost(m, 4, 5000, 0), 5, 100, 0);
assert.equal(S.cost(m, 5).each, null, "no wears, nothing to divide");
const names = [by(1), by(5), by(4), by(71)];
assert.deepEqual([...names].sort(S.byCost(m)).map((i) => i.id), [71, 4, 5, 1]);
assert.deepEqual([...names].sort(S.byCost(m, true)).map((i) => i.id), [5, 4, 71, 1]);
assert.deepEqual(S.cleanLog(JSON.parse(S.backupText(m, tiers)).log, ids), m);
assert.deepEqual(S.cleanLog({ days: {}, paid: { 1: -5, 2: "9", 999: 100, 3: 100 }, before: { 1: 0, 3: 2.5, 4: 7 } }, ids), { ...S.emptyLog(), paid: { 3: 100 }, before: { 4: 7 } });
assert.deepEqual(S.mergeLog(S.setCost(S.emptyLog(), 71, 900, 0), m).paid, { 4: 5000, 5: 100, 71: 900 });
assert.deepEqual(S.setCost(m, 71, null, 0).paid, { 4: 5000, 5: 100 });
let many = S.emptyLog(); for (let i = 1; i <= 10; i++) many = S.setCost(many, i, 100, 0);
assert(S.backupDue(many) && !S.backupDue(S.markBackup(many, "2026-12-29")));

// like versus wear stays quiet until there is enough to go on
let l = S.emptyLog();
for (let d = 0; d < 13; d++) l = S.add(l, S.shift("2026-12-29", d), [4, 5]);
assert.equal(S.disagreements(l, tiers, ITEMS, TAGS, "2027-01-10").ready, false);
l = S.add(l, "2027-01-11", [4, 5]);
const dis = S.disagreements(l, tiers, ITEMS, TAGS, "2027-01-11");
assert(dis.ready && dis.loved.some((i) => i.id === 71) && !dis.loved.some((i) => i.id === 4));
assert(!dis.loved.some((i) => i.id === 40), "summer shorts are not blamed in January");
assert.equal(dis.workhorses.some((i) => i.id === 5), "CDEF".includes(tierOf(tiers, 5)));
assert(S.backupDue(l));

assert.equal(S.seasonStart("2027-03-28"), "2026-11-01"); assert.equal(S.seasonStart("2027-01-02"), "2026-11-01"); assert.equal(S.seasonStart("2027-05-09"), "2027-04-01"); assert.equal(S.seasonStart("2027-08-31"), "2027-06-01");
assert.deepEqual(S.mergeLog(phone, { ...copy, gone: [9] }).gone, [], "an old copy does not remove what was put back");
assert.deepEqual(S.mergeLog(S.emptyLog(), { ...copy, gone: [9] }).gone, [9]);

// wrapped: periods on their real edges, only when over and with enough in them
const pid = (d) => W.periodsOf(d).map((p) => p.id);
assert.deepEqual(pid("2026-12-29"), ["2026-12", "2027-winter", "2026-H2", "2026"]);
assert.deepEqual(pid("2027-02-28"), ["2027-02", "2027-winter", "2027-H1", "2027"]);
assert.deepEqual(pid("2027-06-30"), ["2027-06", "2027-summer", "2027-H1", "2027"]);
const edge = (d, n) => { const p = W.periodsOf(d)[n]; return [p.name, p.from, p.to]; };
assert.deepEqual(edge("2028-01-05", 1), ["Winter 2027/28", "2027-12-01", "2028-02-29"]);
assert.deepEqual(edge("2027-11-30", 1), ["Autumn 2027", "2027-09-01", "2027-11-30"]);
assert.deepEqual(edge("2027-12-31", 2), ["Second half of 2027", "2027-07-01", "2027-12-31"]);
let y = S.emptyLog();
for (let n = 0; n < 6; n++) y = S.add(y, S.shift("2027-01-25", n), [4, 82, n < 3 ? 1 : 18]);
assert.equal(W.ready(y, "2027-02-01").length, 0, "six days are too few");
y = S.add(y, "2027-01-31", [4, 80, 71]);
assert.equal(W.ready(y, "2027-01-31").length, 0, "not over yet");
assert.deepEqual(W.ready(y, "2027-02-01").map((p) => p.id), ["2027-01"]);
assert.equal(W.running(y, "2027-02-01")[0].opens, "2027-03-01");
assert.equal(W.unseen({ ...y, wraps: ["2027-01"] }, "2027-02-01").length, 0); assert.equal(W.unseen(y, "2027-06-01").length, 0, "an old one gets no banner");
let year = S.emptyLog(); for (let d = "2027-01-01"; d <= "2027-12-31"; d = S.shift(d, 1)) year = S.add(year, d, [4]);
assert.deepEqual(W.ready(year, "2028-01-01").slice(0, 3).map((p) => p.kind), ["year", "half", "month"]);
assert.equal(W.ready(year, "2028-01-01").length, 12 + 4 + 2 + 1, "the winter that began in December is still running");
y = S.setCost(S.setCost(y, 4, 5700, 50), 82, 0, 0);
const jan = W.periodsOf("2027-01-05")[0], g = W.sum(y, met.tiers, ITEMS, TAGS, jan);
assert.deepEqual([g.days.length, g.all, g.wears, g.different], [7, 31, 21, 6]);
assert.deepEqual(g.top.map((x) => [x.item.id, x.n]), [[4, 7], [82, 6], [1, 3], [18, 3], [71, 1]]);
assert.equal(g.winners.length, 4); assert(g.winners.some((x) => x.item.type === "shoes" && x.item.id === 82));
assert.deepEqual([g.outfit.items.map((i) => i.id).sort((a, b) => a - b), g.outfit.n, g.outfit.pair], [[1, 4, 82], 3, false]);
assert(g.unworn.length + g.top.filter((x) => ["S", "A"].includes(tierOf(met.tiers, x.item.id))).length === g.loved && !g.unworn.some((i) => TAGS.get(i.id).summer));
assert.deepEqual([g.value.item.id, g.value.each], [4, 100], "free things do not win");
assert.equal(W.sum(S.add(y, "2027-02-03", [4]), met.tiers, ITEMS, TAGS, jan).value.each, 100, "later wears leave an old Wrapped alone");
let alone = S.emptyLog(); for (let n = 0; n < 7; n++) alone = S.add(alone, S.shift("2027-01-01", n), [[1, 18, 20, 23, 33, 44, 45][n], 4, ...(n < 5 ? [82] : [80])]);
assert.deepEqual([W.sum(alone, tiers, ITEMS, TAGS, jan).outfit.pair, W.sum(alone, tiers, ITEMS, TAGS, jan).outfit.n], [true, 5]);
assert.equal(W.sum(S.add(S.emptyLog(), "2027-01-01", [4]), tiers, ITEMS, TAGS, jan).outfit, null);
const seen = { ...y, wraps: ["2027-01", "2027-winter"] };
assert.deepEqual(S.cleanLog(JSON.parse(S.backupText(seen, tiers)).log, ids), seen);
assert.deepEqual(S.cleanLog({ days: {}, wraps: ["2027", "x", 3, "2027"] }, ids).wraps, ["2027"]);
assert.deepEqual(S.mergeLog({ ...S.emptyLog(), wraps: ["2027"] }, seen).wraps, ["2027", "2027-01", "2027-winter"]);

// outfits: every temperature and occasion gives one piece per slot, never an F, never shorts in the cold
let seed = 7; const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
for (const [occasion] of O.OCCASIONS) for (let temp = -10; temp <= 35; temp++) for (let n = 0; n < 4; n++) {
  const ctx = { items: ITEMS, tags: TAGS, tiers, log: S.emptyLog(), temp, occasion };
  const { items, bent } = O.make(ctx, { random });
  const slots = items.map(O.slotOf), at = `${occasion} ${temp}: ${items.map((i) => i.name)}`;
  assert.equal(new Set(slots).size, slots.length, at);
  for (const s of O.layers(temp)) assert(slots.includes(s), `${s} missing, ${at}`);
  assert(items.every((i) => tierOf(tiers, i.id) !== "F"), at);
  if (temp < 23) assert(!items.some((i) => i.type === "shorts"), at);
  if (occasion === "smart" && !bent) assert(items.every((i) => TAGS.get(i.id).d >= 3), at);
  if (occasion === "smart") assert(!items.some((i) => i.type === "shorts"), at);
  if (occasion === "sport") assert(![71, 78].some((x) => items.includes(by(x))) && items.every((i) => O.slotOf(i) !== "shoes" || TAGS.get(i.id).sport), at);
  const c = O.clash(items, TAGS); assert(c.loud.length <= 2 && c.patterns <= 2, at);
  assert(O.reasons(items, ctx, bent).length <= 4);
}
const ctx = { items: ITEMS, tags: TAGS, tiers, log: { ...S.emptyLog(), gone: [71, 78] }, temp: 0, occasion: "casual" };
for (let n = 0; n < 20; n++) { const got = O.make(ctx, { keep: [by(93)], random }).items; assert(got.includes(by(93)) && !got.some((i) => [71, 78].includes(i.id))); }
// the Crocs have holes: only for 18 degrees and up
const shoesAt = (temp) => O.choices("shoes", { items: ITEMS, tags: TAGS, tiers, log: S.emptyLog(), temp, occasion: "casual" }).list.map((i) => i.id);
assert(!shoesAt(5).includes(99) && shoesAt(20).includes(99));

// everything the offline copy lists exists
const sw = readFileSync("public/sw.js", "utf8");
for (const [, f] of sw.matchAll(/"([\w./-]+\.(?:js|css|html|woff2|webmanifest|png))"/g)) assert(existsSync("public/" + f), f);
console.log("app: ok");

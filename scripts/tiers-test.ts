import assert from "node:assert/strict";
import { existsSync } from "node:fs";
// @ts-ignore plain JS module served as is
import * as L from "../public/tiers/logic.js";
// @ts-ignore
import { ITEMS, TYPES } from "../public/tiers/items.js";

type Item = { id: number; type: string; name: string; alt?: boolean };
const items = ITEMS as Item[];
const ids = items.map((i) => i.id);

// wardrobe data
assert.equal(items.length, 97);
assert.deepEqual([...ids].sort((a, b) => a - b), Array.from({ length: 97 }, (_, i) => i + 1));
for (const i of items) {
  assert(TYPES.some((t: { id: string }) => t.id === i.type), i.name);
  for (const f of [`${i.id}`, `s/${i.id}`, ...(i.alt ? [`${i.id}b`] : [])]) assert(existsSync(`public/tiers/img/${f}.webp`), f);
}

// placing, moving and removing never duplicates or loses an item
let s = L.empty();
s = L.place(s, 1, "S"); s = L.place(s, 2, "S"); s = L.place(s, 3, "S", { before: 2 });
assert.deepEqual(s.tiers.S, [1, 3, 2]);
s = L.place(s, 1, "S", { after: 2 });
assert.deepEqual(s.tiers.S, [3, 2, 1]);
s = L.place(s, 3, "F");
assert.deepEqual([s.tiers.S, s.tiers.F], [[2, 1], [3]]);
s = L.place(s, 4, "S", { before: 99, after: 2 });
assert.deepEqual(s.tiers.S, [2, 4, 1]);
assert.equal(L.tierOf(L.remove(s, 4), 4), null);
assert.throws(() => L.place(s, 1, "G"));

// the queue goes on after the current item, wraps round and ends
const four = items.slice(0, 4), [a, b, c, d] = four.map((i) => i.id);
let q = L.place(L.empty(), b, "A");
assert.equal(L.nextUnranked(q, four, a).id, c);
assert.equal(L.nextUnranked(q, four, d).id, a);
for (const id of [a, c, d]) q = L.place(q, id, "C");
assert.equal(L.nextUnranked(q, four, a), null);
assert.equal(L.countRanked(q, four), 4);

// a saved copy comes back the same; bad input is cleaned or refused
assert.deepEqual(L.parse(L.exportText(q, items), ids).tiers, q.tiers);
assert.deepEqual(L.parse(JSON.stringify(q), ids).tiers, q.tiers);
const messy = L.parse('{"tiers":{"S":[1,1,500,"x",null],"A":[1,2],"Z":[3]}}', ids);
assert.deepEqual([messy.tiers.S, messy.tiers.A], [[1], [2]]);
for (const bad of ["", "[]", "null", '{"a":1}', "hello"]) assert.throws(() => L.parse(bad, ids), bad);
console.log("tiers: ok");

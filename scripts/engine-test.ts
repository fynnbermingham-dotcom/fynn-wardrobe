// Sanity checks for the outfit engine and color coding (run: npm test)
import assert from "node:assert/strict";
import { sampleItems } from "../src/data/sampleWardrobe";
import { generateOutfit, scoreOutfit, slotOf } from "../src/lib/outfitEngine";
import { buildColorCode, nameColor } from "../src/lib/color";
import { analysisToDraft } from "../src/lib/vision";
import type { Occasion, Slot } from "../src/types";

const items = sampleItems();
const by = (n: string) => items.find((i) => i.name === n)!;
let seed = 7;
const rng = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

// color naming
assert.equal(nameColor("#1c2540").family, "navy");
assert.equal(buildColorCode("#b8875a").temperature, "warm");
assert.equal(buildColorCode("#f7f7f5").temperature, "neutral");

// rules: neutral base + one statement beats a clash
const good = scoreOutfit({ top: by("White heavyweight tee"), bottom: by("Mid-wash straight jeans"), footwear: by("White leather sneakers"), outerwear: by("Yellow plaid blazer") }, "casual");
const clash = scoreOutfit({ top: by("Red tartan flannel"), bottom: by("Mid-wash straight jeans"), footwear: by("White leather sneakers"), outerwear: by("Yellow plaid blazer") }, "casual");
console.log("good", good.score, good.reasons, "\nclash", clash.score, clash.warnings);
assert.ok(good.score > clash.score + 10, "two loud patterns should score lower");

// proportion rule
const bal = scoreOutfit({ top: by("Navy cable-knit sweater"), bottom: by("Black slim jeans"), footwear: by("Black Chelsea boots") });
assert.ok(bal.reasons.some((r) => r.startsWith("Balanced oversized")), "oversized + slim should be called out");

// generation respects locks, availability and occasion
for (const occ of ["casual", "work", "night", "sporty", "cold-rainy"] as Occasion[]) {
  const scores: number[] = [];
  for (let k = 0; k < 20; k++) {
    const locked: Partial<Record<Slot, any>> = occ === "work" ? { footwear: by("Brown penny loafers") } : {};
    const { outfit, result } = generateOutfit({ items, locked, enabled: { outerwear: true, top: true, bottom: true, footwear: true, accessory: true }, occasion: occ, season: "winter", mode: "smart", rng });
    const picked = Object.values(outfit);
    assert.ok(picked.every((i) => i!.availability === "available"), "laundry items must be excluded");
    if (occ === "work") assert.equal(outfit.footwear?.name, "Brown penny loafers");
    if (occ === "cold-rainy") assert.ok(outfit.outerwear, "cold/rainy needs outerwear");
    assert.ok(outfit.bottom, "needs a bottom or one-piece");
    for (const [s, it] of Object.entries(outfit)) assert.equal(slotOf(it!), s);
    if (outfit.bottom?.category === "onepiece") assert.ok(!outfit.top);
    scores.push(result.score);
  }
  const avg = scores.reduce((a, b) => a + b, 0) / scores.length;
  const sample = generateOutfit({ items, locked: {}, enabled: { outerwear: true, top: true, bottom: true, footwear: true, accessory: true }, occasion: occ, season: "winter", mode: "smart", rng });
  console.log(occ.padEnd(11), "avg", avg.toFixed(1), "|", Object.values(sample.outfit).map((i) => i!.name).join(" + "), "|", sample.result.reasons.join(" • "));
  assert.ok(avg >= 70, `smart ${occ} outfits should average >= 70 (got ${avg})`);
}
// random mode is generally worse than smart
const rand = Array.from({ length: 40 }, () => generateOutfit({ items, locked: {}, enabled: { outerwear: true, top: true, bottom: true, footwear: true, accessory: true }, occasion: "work", mode: "random", rng }).result.score);
console.log("random work avg", (rand.reduce((a, b) => a + b) / rand.length).toFixed(1));

// AI JSON normalisation tolerates bad values
const d = analysisToDraft({ name: "", category: "bogus" as any, subcategory: "x", dominantColorHex: "zz", dominantColorName: "", accentColorHexes: ["#ff0000", "nope"], fit: "weird" as any, neckline: "crew", sleeve: "long", cut: "none", highWaisted: false, pattern: "plaid", seasons: ["winter", "monsoon" as any], formality: 9, warmth: 0, waterproof: false, tags: ["Cozy "], confidence: 0.5 }, undefined, "claude");
assert.equal(d.category, "top"); assert.equal(d.formality, 5); assert.equal(d.warmth, 1); assert.deepEqual(d.seasons, ["winter"]); assert.equal(d.color.accents.length, 1); assert.deepEqual(d.tags, ["cozy"]);
console.log("\nall engine checks passed");

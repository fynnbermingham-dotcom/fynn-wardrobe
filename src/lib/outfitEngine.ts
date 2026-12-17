import {
  BOLD_PATTERNS, NEUTRAL_FAMILIES, SLOTS,
  type GarmentItem, type Occasion, type Season, type Slot,
} from "../types";

export type OutfitPick = Partial<Record<Slot, GarmentItem>>;

export interface ScoreResult {
  score: number; // 0-100
  reasons: string[]; // positives, "Why this works"
  warnings: string[]; // negatives
  parts: Record<string, number>;
}

export function slotOf(item: GarmentItem): Slot {
  switch (item.category) {
    case "top": return "top";
    case "bottom":
    case "onepiece": return "bottom";
    case "outerwear": return "outerwear";
    case "footwear": return "footwear";
    default: return "accessory";
  }
}

export function currentSeason(d = new Date(), southern = false): Season {
  const m = d.getMonth();
  const north: Season = m <= 1 || m === 11 ? "winter" : m <= 4 ? "spring" : m <= 7 ? "summer" : "autumn";
  if (!southern) return north;
  return ({ winter: "summer", summer: "winter", spring: "autumn", autumn: "spring" } as const)[north];
}

interface OccasionProfile {
  min: number; max: number; target: number;
  warmthMin: number; // total warmth wanted
  outerwear: "required" | "optional" | "rare";
  prefer?: (i: GarmentItem) => number; // bonus 0..1
  label: string;
}

export const OCCASION_PROFILE: Record<Occasion, OccasionProfile> = {
  casual: { min: 1, max: 3, target: 2, warmthMin: 0, outerwear: "optional", label: "casual" },
  work: {
    min: 3, max: 5, target: 3.6, warmthMin: 0, outerwear: "optional", label: "work",
    prefer: (i) => (["shirt", "blouse", "trousers", "blazer", "loafers", "sweater"].includes(i.subcategory) ? 1 : 0),
  },
  night: {
    min: 2, max: 5, target: 3.6, warmthMin: 0, outerwear: "optional", label: "a night out",
    prefer: (i) => (i.color.lightness === "low" ? 0.6 : 0) + (["leather", "animal"].includes(i.pattern) ? 0.4 : 0) + (["heels", "boots", "dress"].includes(i.subcategory) ? 0.5 : 0),
  },
  sporty: {
    min: 1, max: 2, target: 1.3, warmthMin: 0, outerwear: "rare", label: "sporty",
    prefer: (i) => (["hoodie", "joggers", "sneakers", "shorts", "t-shirt", "tank top", "hat"].includes(i.subcategory) ? 1 : 0),
  },
  "cold-rainy": {
    min: 1, max: 5, target: 2.6, warmthMin: 11, outerwear: "required", label: "cold, wet weather",
    prefer: (i) => (i.waterproof ? 1 : 0) + (i.subcategory === "boots" ? 0.8 : 0) + (i.warmth >= 4 ? 0.5 : 0) - (i.subcategory === "sandals" || i.subcategory === "shorts" ? 2 : 0),
  },
};

const isNeutral = (i: GarmentItem) => NEUTRAL_FAMILIES.includes(i.color.dominant.family);
const isBold = (i: GarmentItem) => BOLD_PATTERNS.includes(i.pattern);
const hue = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  const r = ((n >> 16) & 255) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
  if (!d) return 0;
  let h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return h * 60;
};
const hueGap = (a: number, b: number) => { const d = Math.abs(a - b) % 360; return d > 180 ? 360 - d : d; };
const lc = (s: string) => s.toLowerCase();
const familyLabel = (f: string) => (f === "denim" ? "denim blue" : f);

export function scoreOutfit(o: OutfitPick, occasion?: Occasion, season?: Season): ScoreResult {
  const items = SLOTS.map((s) => o[s]).filter(Boolean) as GarmentItem[];
  const reasons: string[] = [];
  const warnings: string[] = [];
  const parts: Record<string, number> = {};
  if (items.length === 0) return { score: 0, reasons, warnings: ["Empty outfit"], parts };

  // Main clothing (accessories and shoes carry color less heavily)
  const core = (["outerwear", "top", "bottom"] as Slot[]).map((s) => o[s]).filter(Boolean) as GarmentItem[];
  const all = items;

  // ---------- 1. Colour harmony ----------
  const statements = all.filter((i) => !isNeutral(i));
  const statementFamilies = Array.from(new Set(statements.map((i) => i.color.dominant.family)));
  const coreFamilies = core.map((i) => i.color.dominant.family);
  let color = 0.7;
  const famCounts = coreFamilies.reduce<Record<string, number>>((m, f) => ((m[f] = (m[f] ?? 0) + 1), m), {});
  const monoFam = Object.entries(famCounts).find(([, n]) => n >= Math.max(2, core.length));
  if (monoFam && core.length >= 2) {
    const lights = new Set(core.map((i) => i.color.lightness));
    color = lights.size > 1 ? 0.97 : 0.86;
    const accentNames = core.map((i) => lc(i.color.dominant.name));
    reasons.push(`Monochromatic ${familyLabel(monoFam[0])} palette (${Array.from(new Set(accentNames)).slice(0, 2).join(" & ")})${lights.size > 1 ? " with tonal depth" : ""}`);
  } else if (statementFamilies.length === 0) {
    color = 0.84;
    const names = Array.from(new Set(core.map((i) => lc(i.color.dominant.name)))).slice(0, 3);
    reasons.push(`Clean neutral palette: ${names.join(", ")}`);
  } else if (statementFamilies.length === 1) {
    color = 1;
    const st = statements[0];
    reasons.push(`${st.color.dominant.name} ${st.subcategory} pops against a neutral base`);
  } else if (statementFamilies.length === 2) {
    const hs = statementFamilies.map((f) => hue(statements.find((i) => i.color.dominant.family === f)!.color.dominant.hex));
    const gap = hueGap(hs[0], hs[1]);
    const names = statementFamilies.map((f) => statements.find((i) => i.color.dominant.family === f)!.color.dominant.name.toLowerCase());
    if (gap >= 140) { color = 0.88; reasons.push(`Complementary ${names[0]} and ${names[1]}`); }
    else if (gap <= 50) { color = 0.86; reasons.push(`Analogous ${names[0]} and ${names[1]} flow together`); }
    else { color = 0.4; warnings.push(`${names[0]} and ${names[1]} compete`); }
  } else {
    color = 0.22;
    warnings.push(`${statementFamilies.length} statement colors at once`);
  }
  // temperature clash among statements
  const temps = new Set(statements.map((i) => i.color.temperature).filter((t) => t !== "neutral"));
  if (temps.size > 1 && statementFamilies.length >= 2 && color < 0.85) {
    color -= 0.12;
    warnings.push("Warm and cool tones clash");
  }
  // contrast between top and bottom adds definition
  if (o.top && o.bottom && o.bottom.category !== "onepiece" && o.top.color.lightness !== o.bottom.color.lightness && color > 0.8) {
    color = Math.min(1, color + 0.03);
  }
  parts.color = Math.max(0, color);

  // ---------- 2. Pattern balance ----------
  const bold = all.filter(isBold);
  const textures = all.filter((i) => ["knit", "denim", "leather", "linen", "suede", "corduroy"].includes(i.pattern));
  const stripes = all.filter((i) => i.pattern === "striped");
  let pattern = 0.86;
  if (bold.length === 1 && stripes.length === 0) {
    pattern = 1;
    reasons.push(`${cap(bold[0].pattern)} ${bold[0].subcategory} anchored by solids`);
  } else if (bold.length === 0 && stripes.length === 1) {
    pattern = 0.95;
    reasons.push(`Stripes add rhythm without noise`);
  } else if (bold.length === 0 && stripes.length === 0) {
    pattern = textures.length ? 0.92 : 0.82;
    const kinds = Array.from(new Set(textures.map((t) => t.pattern)));
    if (kinds.length >= 2) reasons.push(`Texture play: ${kinds.slice(0, 2).join(" + ")}`);
  } else if (bold.length + stripes.length === 2) {
    const sameFam = bold.length === 2 && bold[0].color.dominant.family === bold[1].color.dominant.family;
    pattern = sameFam ? 0.55 : 0.32;
    warnings.push(`Two loud patterns (${[...bold, ...stripes].map((i) => i.pattern).join(" + ")})`);
  } else {
    pattern = 0.12;
    warnings.push("Too many patterns");
  }
  parts.pattern = pattern;

  // ---------- 3. Silhouette & proportion ----------
  let silhouette = 0.76;
  const top = o.top, bottom = o.bottom;
  if (bottom?.category === "onepiece") {
    silhouette = 0.88;
    if (o.outerwear && ["cropped", "tailored", "slim"].includes(o.outerwear.shape.fit)) {
      silhouette = 1;
      reasons.push(`${cap(o.outerwear.shape.fit)} ${o.outerwear.subcategory} frames the ${bottom.subcategory}`);
    }
  } else if (top && bottom) {
    const tf = top.shape.fit, bc = bottom.shape.cut, bf = bottom.shape.fit;
    const volTop = tf === "oversized" || tf === "relaxed";
    const slimBottom = ["skinny", "tapered", "straight", "pencil"].includes(bc) || bf === "slim";
    const wideBottom = ["wide-leg", "a-line", "pleated", "bootcut"].includes(bc) || bf === "oversized" || bf === "relaxed";
    if (tf === "cropped" && (bottom.shape.highWaisted || wideBottom)) {
      silhouette = 1;
      reasons.push(`Cropped top with ${bottom.shape.highWaisted ? "high-waisted" : bc} ${bottom.subcategory} lengthens the leg`);
    } else if (volTop && slimBottom) {
      silhouette = 1;
      reasons.push(`Balanced ${tf} top with ${bc === "none" ? bf : bc} ${bottom.subcategory}`);
    } else if ((tf === "slim" || tf === "tailored" || tf === "regular") && wideBottom) {
      silhouette = 0.95;
      reasons.push(`Fitted top balances ${bc !== "none" ? bc : "relaxed"} ${bottom.subcategory}`);
    } else if (volTop && wideBottom) {
      silhouette = tf === "relaxed" && bf !== "oversized" ? 0.68 : 0.45;
      if (silhouette < 0.6) warnings.push("Volume on top and bottom can swamp the frame");
    } else if (tf === "tailored" && bottom.shape.fit === "tailored") {
      silhouette = 0.92;
      reasons.push("Sharp tailored lines throughout");
    }
  }
  parts.silhouette = silhouette;

  // ---------- 4. Formality coherence ----------
  const forms = core.concat(o.footwear ? [o.footwear] : []).map((i) => i.formality);
  const spread = forms.length ? Math.max(...forms) - Math.min(...forms) : 0;
  let formality = spread <= 1 ? 1 : spread === 2 ? 0.7 : 0.35;
  if (spread >= 3) warnings.push("Formality levels are mismatched");
  if (spread === 2 && forms.length >= 3) reasons.push("High-low mix of dressy and casual");
  // ---------- 5. Occasion & weather ----------
  let context = 0.8;
  if (occasion) {
    const p = OCCASION_PROFILE[occasion];
    const avg = forms.reduce((a, b) => a + b, 0) / Math.max(1, forms.length);
    const dist = Math.abs(avg - p.target);
    context = Math.max(0, 1 - dist / 2.5);
    const out = forms.filter((f) => f < p.min || f > p.max).length;
    context -= out * 0.12;
    if (p.prefer) context += Math.max(-0.4, Math.min(0.35, items.reduce((a, i) => a + p.prefer!(i), 0) * 0.1)) - (occasion === "sporty" ? items.filter((i) => ["jeans", "belt", "loafers", "blazer"].includes(i.subcategory)).length * 0.12 : 0);
    const warmth = items.reduce((a, i) => a + (slotOf(i) === "accessory" ? 0 : i.warmth), 0);
    if (p.warmthMin && warmth < p.warmthMin) { context -= 0.3; warnings.push("Not warm enough for the weather"); }
    if (occasion === "cold-rainy") {
      if (!o.outerwear) { context -= 0.4; warnings.push("Needs a coat or jacket"); }
      const ow = o.outerwear;
      if (ow && !ow.waterproof && ow.warmth < 4) { context -= 0.3; warnings.push(`${cap(ow.subcategory)} won't keep out the weather`); }
      if (ow?.waterproof) reasons.push(`Weather-ready: waterproof ${ow.subcategory}`);
      else if (ow && ow.warmth >= 4) reasons.push(`Warm ${ow.subcategory} for the cold`);
      if (o.footwear?.waterproof) reasons.push(`${cap(o.footwear.subcategory)} handle wet streets`);
    }
    if (context > 0.8 && occasion !== "cold-rainy") reasons.push(`Formality pitched right for ${p.label}`);
  }
  if (season) {
    const off = items.filter((i) => i.seasons.length && !i.seasons.includes(season)).length;
    context -= off * 0.15;
    if (season === "winter" || season === "summer") {
      const w = items.filter((i) => slotOf(i) !== "accessory").reduce((a, i) => a + i.warmth, 0);
      if (season === "winter" && w < 9) { context -= 0.2; warnings.push("Light for winter"); }
      if (season === "summer" && w > 11) { context -= 0.2; warnings.push("Heavy for summer"); }
    }
    if (off >= 2) warnings.push(`Some pieces are out of season for ${season}`);
  }
  parts.formality = formality;
  parts.context = Math.max(0, Math.min(1, context));

  // ---------- 6. Freshness ----------
  const avgWear = items.reduce((a, i) => a + i.wearCount, 0) / items.length;
  const fav = items.filter((i) => i.favorite).length;
  parts.fresh = Math.max(0, Math.min(1, 0.7 - avgWear / 60 + fav * 0.08));

  // completeness: needs a bottom/one-piece and a top unless one-piece, and shoes
  let complete = 1;
  if (!o.bottom) complete -= 0.35;
  if (!o.top && o.bottom?.category !== "onepiece") complete -= 0.35;
  if (!o.footwear) complete -= 0.15;

  const w = { color: 0.3, pattern: 0.18, silhouette: 0.17, formality: 0.12, context: 0.17, fresh: 0.06 };
  const raw = Object.entries(w).reduce((a, [k, wt]) => a + (parts[k] ?? 0) * wt, 0);
  const score = Math.round(Math.max(0, Math.min(1, raw * complete)) * 100);
  return { score, reasons: dedupe(reasons).slice(0, 4), warnings: dedupe(warnings), parts };
}

function cap(s: string) { return s.charAt(0).toUpperCase() + s.slice(1); }
function dedupe(a: string[]) { return Array.from(new Set(a)); }

// ---------------- Generation ----------------

export interface GenerateOptions {
  items: GarmentItem[];
  locked: Partial<Record<Slot, GarmentItem | null>>; // null = slot locked empty
  enabled: Record<Slot, boolean>;
  occasion?: Occasion;
  season?: Season;
  mode: "smart" | "random";
  /** previous outfit to avoid repeating */
  avoid?: OutfitPick;
  rng?: () => number;
}

export function eligible(items: GarmentItem[], occasion?: Occasion, season?: Season) {
  let avail = items.filter((i) => i.availability === "available");
  if (season) avail = avail.filter((i) => !i.seasons.length || i.seasons.includes(season));
  if (!occasion) return avail;
  const p = OCCASION_PROFILE[occasion];
  // Loose: allow one step outside the range so small closets still work
  return avail.filter((i) => i.formality >= p.min - 1 && i.formality <= p.max + 1 && !(occasion === "cold-rainy" && i.warmth <= 1 && slotOf(i) !== "accessory"));
}

function pickRand<T>(a: T[], rng: () => number): T | undefined {
  return a.length ? a[Math.floor(rng() * a.length)] : undefined;
}

function randomOutfit(pool: Record<Slot, GarmentItem[]>, opt: GenerateOptions, rng: () => number): OutfitPick {
  const o: OutfitPick = {};
  const occ = opt.occasion ? OCCASION_PROFILE[opt.occasion] : undefined;
  for (const s of SLOTS) {
    if (s in opt.locked) { const v = opt.locked[s]; if (v) o[s] = v; continue; }
    if (!opt.enabled[s]) continue;
    if (s === "outerwear" && opt.mode === "smart") {
      const need = occ?.outerwear === "required" || opt.season === "winter";
      const chance = need ? 1 : occ?.outerwear === "rare" ? 0.1 : opt.season === "summer" ? 0.15 : 0.55;
      if (rng() > chance) continue;
    }
    if (s === "accessory" && opt.mode === "smart" && rng() > 0.6) continue;
    o[s] = pickRand(pool[s], rng);
  }
  // one-piece in bottom slot replaces the top (unless top was explicitly locked)
  if (o.bottom?.category === "onepiece" && !opt.locked.top) delete o.top;
  if (opt.locked.top && o.bottom?.category === "onepiece" && !opt.locked.bottom) {
    o.bottom = pickRand(pool.bottom.filter((i) => i.category === "bottom"), rng);
  }
  return o;
}

const sameOutfit = (a?: OutfitPick, b?: OutfitPick) => !!a && !!b && SLOTS.every((s) => a[s]?.id === b[s]?.id);

export function generateOutfit(opt: GenerateOptions): { outfit: OutfitPick; result: ScoreResult } {
  const rng = opt.rng ?? Math.random;
  const base = opt.mode === "smart" ? eligible(opt.items, opt.occasion, opt.season) : opt.items.filter((i) => i.availability === "available");
  const pool = Object.fromEntries(SLOTS.map((s) => [s, base.filter((i) => slotOf(i) === s)])) as Record<Slot, GarmentItem[]>;
  // if a smart filter emptied a slot, fall back to every available item for it
  for (const s of SLOTS) if (!pool[s].length) pool[s] = opt.items.filter((i) => i.availability === "available" && slotOf(i) === s);

  if (opt.mode === "random") {
    let o = randomOutfit(pool, opt, rng);
    for (let t = 0; t < 5 && sameOutfit(o, opt.avoid); t++) o = randomOutfit(pool, opt, rng);
    return { outfit: o, result: scoreOutfit(o, opt.occasion, opt.season) };
  }
  const tries = 700;
  const scored: { o: OutfitPick; r: ScoreResult }[] = [];
  for (let t = 0; t < tries; t++) {
    const o = randomOutfit(pool, opt, rng);
    if (sameOutfit(o, opt.avoid)) continue;
    scored.push({ o, r: scoreOutfit(o, opt.occasion, opt.season) });
  }
  scored.sort((a, b) => b.r.score - a.r.score);
  // pick among the top few distinct outfits so repeated taps give variety
  const top: typeof scored = [];
  for (const s of scored) { if (!top.some((x) => sameOutfit(x.o, s.o))) top.push(s); if (top.length >= 6) break; }
  const best = top.length ? top[Math.floor(rng() * Math.min(top.length, 4))] : { o: {}, r: scoreOutfit({}) };
  return { outfit: best.o, result: best.r };
}

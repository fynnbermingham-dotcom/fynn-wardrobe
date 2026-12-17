import { buildColorCode } from "../lib/color";
import type {
  Category, Cut, FitType, Formality, GarmentItem, Neckline, OutfitCombination, PatternType, Season, SleeveLength, WearLog,
} from "../types";

interface Seed {
  name: string; cat: Category; sub: string; hex: string; acc?: string[];
  fit?: FitType; neck?: Neckline; sleeve?: SleeveLength; cut?: Cut; hw?: boolean;
  pat?: PatternType; seasons?: Season[]; f: Formality; warm: 1 | 2 | 3 | 4 | 5;
  tags?: string[]; brand?: string; wears?: number; daysAgo?: number; fav?: boolean;
  laundry?: boolean; wp?: boolean;
}

const S: Seed[] = [
  // Tops
  { name: "White heavyweight tee", cat: "top", sub: "t-shirt", hex: "#f5f4ef", fit: "relaxed", neck: "crew", sleeve: "short", f: 2, warm: 1, tags: ["basic", "minimal"], brand: "Uniqlo U", wears: 24, daysAgo: 3, fav: true },
  { name: "Black boxy tee", cat: "top", sub: "t-shirt", hex: "#141414", fit: "oversized", neck: "crew", sleeve: "short", f: 2, warm: 1, tags: ["basic", "streetwear"], wears: 19, daysAgo: 6 },
  { name: "Breton stripe top", cat: "top", sub: "t-shirt", hex: "#f2efe6", acc: ["#1c2540"], fit: "regular", neck: "boat", sleeve: "long", pat: "striped", f: 2, warm: 2, seasons: ["spring", "summer", "autumn"], tags: ["french", "classic"], brand: "Saint James", wears: 11, daysAgo: 12, fav: true },
  { name: "Light blue oxford shirt", cat: "top", sub: "shirt", hex: "#a9c4e2", fit: "regular", neck: "button-down", sleeve: "long", f: 3, warm: 2, tags: ["preppy", "work"], wears: 15, daysAgo: 4 },
  { name: "Crisp white poplin shirt", cat: "top", sub: "shirt", hex: "#f7f7f5", fit: "tailored", neck: "collared", sleeve: "long", f: 4, warm: 2, tags: ["work", "classic"], brand: "COS", wears: 9, daysAgo: 20 },
  { name: "Red tartan flannel", cat: "top", sub: "shirt", hex: "#a8202c", acc: ["#1c2540", "#2f2f2f"], fit: "relaxed", neck: "collared", sleeve: "long", pat: "plaid", seasons: ["autumn", "winter"], f: 2, warm: 3, tags: ["grunge", "cozy"], wears: 7, daysAgo: 30 },
  { name: "Navy cable-knit sweater", cat: "top", sub: "sweater", hex: "#1f2a48", fit: "oversized", neck: "crew", sleeve: "long", pat: "knit", seasons: ["autumn", "winter"], f: 3, warm: 4, tags: ["cozy", "preppy"], wears: 13, daysAgo: 2, fav: true },
  { name: "Oatmeal merino crewneck", cat: "top", sub: "sweater", hex: "#d8cbb0", fit: "regular", neck: "crew", sleeve: "long", pat: "knit", seasons: ["autumn", "winter", "spring"], f: 3, warm: 3, tags: ["minimal", "quiet luxury"], wears: 10, daysAgo: 9 },
  { name: "Charcoal turtleneck", cat: "top", sub: "sweater", hex: "#3a3b3f", fit: "slim", neck: "turtleneck", sleeve: "long", pat: "knit", seasons: ["autumn", "winter"], f: 4, warm: 3, tags: ["minimal", "evening"], wears: 6, daysAgo: 15 },
  { name: "Heather grey hoodie", cat: "top", sub: "hoodie", hex: "#9b9da1", fit: "oversized", neck: "hooded", sleeve: "long", f: 1, warm: 3, tags: ["lounge", "sporty"], wears: 31, daysAgo: 1 },
  { name: "Cream satin blouse", cat: "top", sub: "blouse", hex: "#efe5cf", fit: "relaxed", neck: "v-neck", sleeve: "long", f: 4, warm: 1, tags: ["evening", "work"], wears: 4, daysAgo: 40 },
  { name: "Ribbed black tank", cat: "top", sub: "tank top", hex: "#161616", fit: "cropped", neck: "scoop", sleeve: "sleeveless", pat: "knit", seasons: ["spring", "summer"], f: 2, warm: 1, tags: ["basic", "going out"], wears: 8, daysAgo: 25 },
  { name: "Sage linen shirt", cat: "top", sub: "shirt", hex: "#9fb08f", fit: "relaxed", neck: "collared", sleeve: "long", pat: "linen", seasons: ["spring", "summer"], f: 3, warm: 1, tags: ["holiday", "relaxed"], wears: 3, daysAgo: 120 },
  { name: "Vintage graphic tee", cat: "top", sub: "t-shirt", hex: "#2b2b2e", acc: ["#e0a12a", "#c8392f"], fit: "oversized", neck: "crew", sleeve: "short", pat: "graphic", f: 1, warm: 1, tags: ["streetwear", "band tee"], wears: 5, daysAgo: 60, laundry: true },
  // Bottoms
  { name: "Mid-wash straight jeans", cat: "bottom", sub: "jeans", hex: "#5a78a2", fit: "regular", cut: "straight", hw: true, pat: "denim", f: 2, warm: 3, tags: ["everyday"], brand: "Levi's 501", wears: 38, daysAgo: 2, fav: true },
  { name: "Black slim jeans", cat: "bottom", sub: "jeans", hex: "#1e1e22", fit: "slim", cut: "skinny", pat: "denim", f: 2, warm: 3, tags: ["night", "everyday"], wears: 17, daysAgo: 8 },
  { name: "Ecru wide-leg jeans", cat: "bottom", sub: "jeans", hex: "#e6dcc4", fit: "relaxed", cut: "wide-leg", hw: true, pat: "denim", seasons: ["spring", "summer"], f: 2, warm: 2, tags: ["70s"], wears: 6, daysAgo: 35 },
  { name: "Charcoal tailored trousers", cat: "bottom", sub: "trousers", hex: "#3b3d42", fit: "tailored", cut: "straight", hw: true, f: 4, warm: 3, tags: ["work"], wears: 14, daysAgo: 5 },
  { name: "Camel pleated wide trousers", cat: "bottom", sub: "trousers", hex: "#b58a5e", fit: "relaxed", cut: "wide-leg", hw: true, f: 4, warm: 3, seasons: ["autumn", "winter", "spring"], tags: ["quiet luxury", "work"], wears: 5, daysAgo: 18 },
  { name: "Olive cargo pants", cat: "bottom", sub: "trousers", hex: "#5b5f36", fit: "relaxed", cut: "straight", f: 2, warm: 3, tags: ["utility", "streetwear"], wears: 9, daysAgo: 22 },
  { name: "Black pleated midi skirt", cat: "bottom", sub: "skirt", hex: "#151515", fit: "regular", cut: "pleated", hw: true, f: 3, warm: 2, tags: ["versatile"], wears: 7, daysAgo: 28 },
  { name: "Grey fleece joggers", cat: "bottom", sub: "joggers", hex: "#7f8186", fit: "relaxed", cut: "tapered", f: 1, warm: 3, tags: ["lounge", "gym"], wears: 22, daysAgo: 4 },
  { name: "Navy chino shorts", cat: "bottom", sub: "shorts", hex: "#26304d", fit: "regular", cut: "straight", seasons: ["summer"], f: 2, warm: 1, tags: ["summer"], wears: 4, daysAgo: 150 },
  // One-piece
  { name: "Black slip dress", cat: "onepiece", sub: "dress", hex: "#121212", fit: "slim", neck: "v-neck", sleeve: "sleeveless", cut: "a-line", f: 4, warm: 1, seasons: ["spring", "summer", "autumn"], tags: ["evening", "minimal"], wears: 5, daysAgo: 45, fav: true },
  { name: "Floral midi wrap dress", cat: "onepiece", sub: "dress", hex: "#2f4a3a", acc: ["#e9b8b2", "#f2e7c9"], fit: "regular", neck: "v-neck", sleeve: "three-quarter", cut: "a-line", pat: "floral", seasons: ["spring", "summer"], f: 3, warm: 2, tags: ["romantic"], wears: 3, daysAgo: 80 },
  // Outerwear
  { name: "Camel wool overcoat", cat: "outerwear", sub: "coat", hex: "#b88a5c", fit: "regular", neck: "lapel", sleeve: "long", seasons: ["autumn", "winter"], f: 4, warm: 5, tags: ["classic", "investment"], brand: "Arket", wears: 20, daysAgo: 2, fav: true },
  { name: "Black leather biker", cat: "outerwear", sub: "jacket", hex: "#1a1a1a", fit: "cropped", neck: "lapel", sleeve: "long", pat: "leather", seasons: ["spring", "autumn"], f: 3, warm: 3, tags: ["rock", "night"], wears: 16, daysAgo: 10 },
  { name: "Light-wash denim jacket", cat: "outerwear", sub: "jacket", hex: "#8fa9c7", fit: "regular", neck: "collared", sleeve: "long", pat: "denim", seasons: ["spring", "summer", "autumn"], f: 2, warm: 2, tags: ["casual"], wears: 12, daysAgo: 27 },
  { name: "Navy double-breasted blazer", cat: "outerwear", sub: "blazer", hex: "#1d2643", fit: "tailored", neck: "lapel", sleeve: "long", f: 4, warm: 3, tags: ["work", "preppy"], wears: 8, daysAgo: 11 },
  { name: "Grey houndstooth blazer", cat: "outerwear", sub: "blazer", hex: "#6c6d70", acc: ["#1b1b1b", "#d9d9d6"], fit: "relaxed", neck: "lapel", sleeve: "long", pat: "houndstooth", seasons: ["autumn", "winter"], f: 4, warm: 3, tags: ["vintage"], wears: 2, daysAgo: 95 },
  { name: "Olive rain parka", cat: "outerwear", sub: "coat", hex: "#4f5530", fit: "relaxed", neck: "hooded", sleeve: "long", seasons: ["autumn", "winter", "spring"], f: 2, warm: 4, wp: true, tags: ["utility", "rain"], wears: 9, daysAgo: 7 },
  { name: "Yellow plaid blazer", cat: "outerwear", sub: "blazer", hex: "#e8c41a", acc: ["#1b1b1b", "#f4f4f2"], fit: "tailored", neck: "lapel", sleeve: "long", pat: "plaid", f: 3, warm: 3, tags: ["statement", "90s"], wears: 1, daysAgo: 200, fav: true },
  // Footwear
  { name: "White leather sneakers", cat: "footwear", sub: "sneakers", hex: "#f4f3ee", pat: "leather", f: 2, warm: 2, tags: ["everyday", "minimal"], brand: "Common Projects", wears: 45, daysAgo: 1, fav: true },
  { name: "Black Chelsea boots", cat: "footwear", sub: "boots", hex: "#18181a", pat: "leather", seasons: ["autumn", "winter", "spring"], f: 3, warm: 4, wp: true, tags: ["versatile"], wears: 27, daysAgo: 5 },
  { name: "Brown penny loafers", cat: "footwear", sub: "loafers", hex: "#5a3322", pat: "leather", f: 4, warm: 2, tags: ["preppy", "work"], wears: 10, daysAgo: 14 },
  { name: "Grey running trainers", cat: "footwear", sub: "sneakers", hex: "#a5a8ad", acc: ["#e8572a"], f: 1, warm: 2, tags: ["gym", "sporty"], wears: 18, daysAgo: 6 },
  { name: "Black strappy heels", cat: "footwear", sub: "heels", hex: "#141414", pat: "leather", f: 5, warm: 1, tags: ["evening"], wears: 3, daysAgo: 45 },
  { name: "Tan suede sandals", cat: "footwear", sub: "sandals", hex: "#b48a62", pat: "suede", seasons: ["summer"], f: 2, warm: 1, tags: ["holiday"], wears: 2, daysAgo: 140 },
  // Accessories
  { name: "Black leather tote", cat: "accessory", sub: "bag", hex: "#1a1a1a", pat: "leather", f: 3, warm: 1, tags: ["work", "everyday"], wears: 30, daysAgo: 2 },
  { name: "Cognac belt", cat: "accessory", sub: "belt", hex: "#8a4a26", pat: "leather", f: 3, warm: 1, tags: ["classic"], wears: 12, daysAgo: 9 },
  { name: "Burgundy wool scarf", cat: "accessory", sub: "scarf", hex: "#6a1c2c", pat: "knit", seasons: ["autumn", "winter"], f: 3, warm: 3, tags: ["cozy"], wears: 8, daysAgo: 3 },
  { name: "Navy baseball cap", cat: "accessory", sub: "hat", hex: "#1f2843", f: 1, warm: 1, tags: ["sporty"], wears: 14, daysAgo: 16 },
  { name: "Tortoise sunglasses", cat: "accessory", sub: "sunglasses", hex: "#6b4024", acc: ["#c08a4a"], pat: "animal", seasons: ["spring", "summer"], f: 2, warm: 1, tags: ["summer"], wears: 6, daysAgo: 70 },
];

function isoDaysAgo(n: number) {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return localDate(d);
}

export function localDate(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function sampleItems(): GarmentItem[] {
  return S.map((s, i) => {
    const isTopish = s.cat === "top" || s.cat === "outerwear" || s.cat === "onepiece";
    return {
      id: `sample-${i + 1}`,
      name: s.name,
      category: s.cat,
      subcategory: s.sub,
      color: buildColorCode(s.hex, s.acc ?? []),
      shape: {
        fit: s.fit ?? "regular",
        neckline: s.neck ?? "none",
        sleeve: s.sleeve ?? (isTopish ? "long" : "none"),
        cut: s.cut ?? "none",
        highWaisted: !!s.hw,
      },
      pattern: s.pat ?? "solid",
      seasons: s.seasons ?? [],
      formality: s.f,
      warmth: s.warm,
      waterproof: !!s.wp,
      tags: s.tags ?? [],
      brand: s.brand,
      favorite: !!s.fav,
      wearCount: s.wears ?? 0,
      lastWorn: s.daysAgo != null ? isoDaysAgo(s.daysAgo) : undefined,
      availability: s.laundry ? "laundry" : "available",
      createdAt: new Date(Date.now() - (i + 1) * 86400000 * 3).toISOString(),
      aiSource: "sample",
    };
  });
}

export function sampleOutfits(): OutfitCombination[] {
  const id = (n: number) => `sample-${n}`;
  return [
    {
      id: "look-1", name: "Monday uniform", items: { outerwear: id(29), top: id(5), bottom: id(18), footwear: id(35), accessory: id(39) },
      occasion: "work", tags: ["work", "classic"], notes: "Swap to the oxford when it's warm.", favorite: true,
      createdAt: new Date(Date.now() - 86400000 * 20).toISOString(), wornOn: [isoDaysAgo(11), isoDaysAgo(4)],
      reasons: ["Monochromatic navy & charcoal palette", "Sharp tailored lines throughout"], score: 88,
    },
    {
      id: "look-2", name: "Saturday coffee", items: { top: id(7), bottom: id(15), footwear: id(33) },
      occasion: "casual", tags: ["weekend"], favorite: false,
      createdAt: new Date(Date.now() - 86400000 * 9).toISOString(), wornOn: [isoDaysAgo(2)],
      reasons: ["Balanced oversized top with straight jeans", "Texture play: knit + denim"], score: 91,
    },
    {
      id: "look-3", name: "Gallery opening", items: { outerwear: id(27), bottom: id(24), footwear: id(34) },
      occasion: "night", tags: ["evening"], favorite: true,
      createdAt: new Date(Date.now() - 86400000 * 50).toISOString(), wornOn: [isoDaysAgo(45)],
      reasons: ["Clean neutral palette: jet black", "Cropped biker frames the dress"], score: 90,
    },
  ];
}

export function sampleWearLog(): WearLog[] {
  const fromLooks = sampleOutfits().flatMap((o) => o.wornOn.map((d) => ({ date: d, outfitId: o.id, itemIds: Object.values(o.items) as string[] })));
  // a month of everyday outfits so the calendar isn't empty
  const combos = [
    [1, 15, 33], [10, 22, 36], [4, 18, 35, 26], [7, 16, 34, 41], [8, 19, 34, 39], [2, 20, 33, 27],
    [3, 17, 33], [9, 21, 34, 27], [6, 15, 33, 40], [4, 30, 18, 35], [12, 21, 37], [1, 31, 15, 34],
  ];
  const taken = new Set(fromLooks.map((e) => e.date));
  const extra: WearLog[] = [];
  for (let d = 1, k = 0; d <= 30; d += 2, k++) {
    const date = isoDaysAgo(d + (k % 3 === 0 ? 1 : 0));
    if (taken.has(date)) continue;
    taken.add(date);
    extra.push({ date, itemIds: combos[k % combos.length].map((n) => `sample-${n}`) });
  }
  return [...fromLooks, ...extra];
}

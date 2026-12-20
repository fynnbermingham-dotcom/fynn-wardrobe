import Anthropic from "@anthropic-ai/sdk";
import {
  CATEGORIES, CUTS, FITS, NECKLINES, PATTERNS, SEASONS, SLEEVES,
  type AISettings, type Category, type Cut, type FitType, type Formality, type GarmentItem,
  type Neckline, type PatternType, type Season, type SleeveLength,
} from "../types";
import { buildColorCode, familyOf, hslOf, nameColor } from "./color";
import { contrastOfTop2, type ProcessedImage } from "./image";
import imagenetMap from "./imagenet-map.json";
import type { FashionResult } from "./fashion";

/** What a vision model (or the heuristic) returns. Strict JSON, a subset of GarmentItem. */
export interface GarmentAnalysis {
  name: string;
  category: Category;
  subcategory: string;
  dominantColorHex: string;
  dominantColorName: string;
  accentColorHexes: string[];
  fit: FitType;
  neckline: Neckline;
  sleeve: SleeveLength;
  cut: Cut;
  highWaisted: boolean;
  pattern: PatternType;
  seasons: Season[];
  formality: number;
  warmth: number;
  waterproof: boolean;
  tags: string[];
  confidence: number;
}

const ALL_SUBS = Array.from(new Set(Object.values(CATEGORIES).flat()));

/** JSON Schema used for both Claude structured outputs and Gemini responseJsonSchema */
export const ANALYSIS_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: [
    "name", "category", "subcategory", "dominantColorHex", "dominantColorName", "accentColorHexes",
    "fit", "neckline", "sleeve", "cut", "highWaisted", "pattern", "seasons", "formality",
    "warmth", "waterproof", "tags", "confidence",
  ],
  properties: {
    name: { type: "string", description: "Short descriptive name, e.g. 'Navy oversized crewneck sweater'" },
    category: { type: "string", enum: Object.keys(CATEGORIES) },
    subcategory: { type: "string", enum: ALL_SUBS },
    dominantColorHex: { type: "string", description: "Dominant garment color as #rrggbb (ignore background)" },
    dominantColorName: { type: "string" },
    accentColorHexes: { type: "array", items: { type: "string" }, description: "0-3 secondary colors as #rrggbb" },
    fit: { type: "string", enum: FITS },
    neckline: { type: "string", enum: NECKLINES },
    sleeve: { type: "string", enum: SLEEVES },
    cut: { type: "string", enum: CUTS },
    highWaisted: { type: "boolean" },
    pattern: { type: "string", enum: PATTERNS },
    seasons: { type: "array", items: { type: "string", enum: SEASONS }, description: "Empty array = all-season" },
    formality: { type: "integer", description: "1 loungewear/athletic, 2 casual, 3 smart casual, 4 business, 5 formal" },
    warmth: { type: "integer", description: "1 very light (linen tee) to 5 heavy (wool coat)" },
    waterproof: { type: "boolean" },
    tags: { type: "array", items: { type: "string" }, description: "2-5 short lowercase style tags, e.g. 'minimal', 'streetwear', 'preppy'" },
    confidence: { type: "number", description: "0-1 overall confidence" },
  },
} as const;

const PROMPT = `You are a fashion cataloguing assistant for a digital wardrobe app.
Analyse the single garment or accessory in the photo (ignore the background, hanger, hands or the person wearing it) and code its attributes.
Rules:
- category/subcategory must come from the allowed enums. Use neckline "none" and sleeve "none" for bottoms, footwear and accessories; cut "none" for anything that is not trousers/shorts/skirt/dress.
- dominantColorHex is the garment's main fabric color, not the background. Give accentColorHexes only for clearly visible secondary colors (trim, stripes, print).
- pattern: pick the most visually defining one. Plain denim is "denim", plain knitwear with visible ribbing/cable is "knit", smooth leather is "leather".
- seasons: list the seasons it suits; use [] if it is truly all-season.
- formality 1-5 and warmth 1-5 as integers.
Return only the JSON object.`;

export class VisionError extends Error {}

function stripDataUrl(d: string) {
  const m = /^data:(.*?);base64,(.*)$/.exec(d);
  if (!m) throw new VisionError("Unsupported image data");
  return { mediaType: m[1] as "image/jpeg" | "image/png" | "image/webp" | "image/gif", data: m[2] };
}

export async function analyzeWithClaude(img: ProcessedImage, s: AISettings): Promise<GarmentAnalysis> {
  if (!s.claudeKey) throw new VisionError("Add your Anthropic API key in AI setup.");
  const client = new Anthropic({ apiKey: s.claudeKey, dangerouslyAllowBrowser: true, maxRetries: 1 });
  const { mediaType, data } = stripDataUrl(img.analysisJpeg);
  try {
    const res = await client.beta.messages.create({
      model: s.claudeModel || "claude-opus-5-5",
      max_tokens: 4000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: "low", format: { type: "json_schema", schema: ANALYSIS_SCHEMA as unknown as Record<string, unknown> } },
      messages: [
        {
          role: "user",
          content: [
            { type: "image", source: { type: "base64", media_type: mediaType, data } },
            { type: "text", text: PROMPT },
          ],
        },
      ],
    });
    if (res.stop_reason === "refusal") throw new VisionError("Claude declined to analyse this image.");
    const text = res.content.map((b) => (b.type === "text" ? b.text : "")).join("");
    return JSON.parse(text) as GarmentAnalysis;
  } catch (e) {
    if (e instanceof VisionError) throw e;
    if (e instanceof Anthropic.AuthenticationError) throw new VisionError("Anthropic rejected the API key.");
    if (e instanceof Anthropic.RateLimitError) throw new VisionError("Anthropic rate limit reached. Try again in a moment.");
    if (e instanceof Anthropic.APIConnectionError) throw new VisionError("Could not reach Anthropic (offline or blocked).");
    if (e instanceof Anthropic.APIError) throw new VisionError(`Anthropic error ${e.status ?? ""}: ${e.message}`);
    if (e instanceof SyntaxError) throw new VisionError("Claude returned malformed JSON.");
    throw e;
  }
}

const GEMINI_BASE = "https://generativelanguage.googleapis.com/v1beta";

export async function analyzeWithGemini(img: ProcessedImage, s: AISettings): Promise<GarmentAnalysis> {
  if (!s.geminiKey) throw new VisionError("Add your Gemini API key in AI setup.");
  const { mediaType, data } = stripDataUrl(img.analysisJpeg);
  const model = (s.geminiModel || "gemini-3-flash-preview").replace(/^models\//, "");
  const call = async (withSchema: boolean) => {
    const body = {
      contents: [{ role: "user", parts: [{ inline_data: { mime_type: mediaType, data } }, { text: PROMPT + (withSchema ? "" : "\nJSON schema:\n" + JSON.stringify(ANALYSIS_SCHEMA)) }] }],
      generationConfig: {
        responseMimeType: "application/json",
        ...(withSchema ? { responseJsonSchema: ANALYSIS_SCHEMA } : {}),
        temperature: 0.2,
      },
    };
    let r: Response;
    try {
      r = await fetch(`${GEMINI_BASE}/models/${encodeURIComponent(model)}:generateContent`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": s.geminiKey },
        body: JSON.stringify(body),
      });
    } catch {
      throw new VisionError("Could not reach Gemini (offline or blocked).");
    }
    return r;
  };
  let r = await call(true);
  if (r.status === 400) r = await call(false); // older models without JSON-schema support
  if (!r.ok) {
    let msg = `Gemini error ${r.status}`;
    try { msg += ": " + ((await r.json()).error?.message ?? ""); } catch { /* ignore */ }
    throw new VisionError(msg);
  }
  const j = await r.json();
  const text: string = j.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text ?? "").join("") ?? "";
  try {
    return JSON.parse(text.replace(/^```json\s*|```\s*$/g, "")) as GarmentAnalysis;
  } catch {
    throw new VisionError("Gemini returned malformed JSON.");
  }
}

export async function listGeminiModels(key: string): Promise<string[]> {
  const r = await fetch(`${GEMINI_BASE}/models?pageSize=200`, { headers: { "x-goog-api-key": key } });
  if (!r.ok) throw new VisionError(`Gemini error ${r.status}`);
  const j = await r.json();
  return (j.models ?? [])
    .filter((m: { supportedGenerationMethods?: string[]; name: string }) =>
      m.supportedGenerationMethods?.includes("generateContent") && /gemini/.test(m.name))
    .map((m: { name: string }) => m.name.replace(/^models\//, ""));
}

// ---------------- Heuristic fallback (offline / no key) ----------------

const KEYWORDS: [RegExp, Category, string][] = [
  [/t-?shirt|tee\b/i, "top", "t-shirt"], [/polo/i, "top", "polo"], [/blouse/i, "top", "blouse"],
  [/hood/i, "top", "hoodie"], [/sweat|jumper|knit|sweater|pullover/i, "top", "sweater"],
  [/shirt|oxford/i, "top", "shirt"], [/tank|cami/i, "top", "tank top"],
  [/jean|denim/i, "bottom", "jeans"], [/trouser|pant|chino|slacks/i, "bottom", "trousers"],
  [/short/i, "bottom", "shorts"], [/skirt/i, "bottom", "skirt"], [/jogger|sweatpant/i, "bottom", "joggers"],
  [/dress|gown/i, "onepiece", "dress"], [/jumpsuit|overall/i, "onepiece", "jumpsuit"],
  [/blazer/i, "outerwear", "blazer"], [/coat|trench|parka/i, "outerwear", "coat"],
  [/jacket|bomber|puffer/i, "outerwear", "jacket"], [/cardigan/i, "outerwear", "cardigan"],
  [/sneaker|trainer|runner/i, "footwear", "sneakers"], [/boot/i, "footwear", "boots"],
  [/loafer/i, "footwear", "loafers"], [/heel|pump/i, "footwear", "heels"], [/sandal/i, "footwear", "sandals"],
  [/bag|tote|purse/i, "accessory", "bag"], [/hat|cap|beanie/i, "accessory", "hat"],
  [/belt/i, "accessory", "belt"], [/scarf/i, "accessory", "scarf"], [/sunglass/i, "accessory", "sunglasses"],
];

/**
 * ImageNet classes (EfficientNet-Lite0, on-device) that say something about a garment, mapped
 * onto Fynn's taxonomy. Weight scales how much we trust that class for the subcategory.
 */
const IMAGENET_MAP = imagenetMap.map as unknown as Record<string, [Category, string, number]>;
/** Texture hints from ImageNet (material classes) */
const IMAGENET_TEXTURE: Record<string, PatternType> = { wool: "knit", velvet: "suede", "chain mail": "knit" };

export interface ModelGuess { category: Category; sub: string; score: number; texture?: PatternType }

/** Sum mapped ImageNet probabilities per subcategory and return the best guess. */
export function guessFromClasses(classes: { label: string; score: number }[] | null | undefined): ModelGuess | null {
  if (!classes?.length) return null;
  const acc = new Map<string, { category: Category; sub: string; score: number }>();
  let texture: PatternType | undefined, texScore = 0;
  for (const c of classes) {
    const m = IMAGENET_MAP[c.label] ?? IMAGENET_MAP[c.label.toLowerCase()];
    if (m) {
      const k = m[0] + "/" + m[1];
      const e = acc.get(k) ?? { category: m[0], sub: m[1], score: 0 };
      e.score += c.score * m[2];
      acc.set(k, e);
    }
    const t = IMAGENET_TEXTURE[c.label];
    if (t && c.score > texScore) { texture = t; texScore = c.score; }
  }
  const best = [...acc.values()].sort((a, b) => b.score - a.score)[0];
  if (!best) return texScore > 0.25 ? { category: "top", sub: "sweater", score: 0, texture } : null;
  return { ...best, texture: texScore > 0.2 ? texture : undefined };
}

export interface TypeOption { category: Category; sub: string; p: number }

/** Top garment types from the fashion model, as Fynn categories */
export function fashionTypes(f: FashionResult | null | undefined, n = 3): TypeOption[] {
  if (!f?.type?.length) return [];
  return f.type.slice(0, n).map(({ key, p }) => {
    const [category, sub] = key.split("/") as [Category, string];
    return { category, sub, p };
  });
}

/** Up to n type options to offer as one-tap fixes: the fashion model's ranking, else ImageNet's. */
export function typeAlternatives(img: Pick<ProcessedImage, "fashion" | "classes">, n = 3): TypeOption[] {
  const f = fashionTypes(img.fashion, n);
  if (f.length) return f;
  if (!img.classes?.length) return [];
  const acc = new Map<string, TypeOption>();
  for (const c of img.classes) {
    const m = IMAGENET_MAP[c.label] ?? IMAGENET_MAP[c.label.toLowerCase()];
    if (!m) continue;
    const k = m[0] + "/" + m[1];
    const e = acc.get(k) ?? { category: m[0], sub: m[1], p: 0 };
    e.p += c.score * m[2];
    acc.set(k, e);
  }
  return [...acc.values()].sort((a, b) => b.p - a.p).slice(0, n);
}

const FORMALITY_BY_SUB: Record<string, number> = {
  hoodie: 1, joggers: 1, "t-shirt": 2, "tank top": 2, polo: 2, sneakers: 2, jeans: 2, shorts: 2, sweater: 3, shirt: 3,
  blouse: 3, trousers: 3, dress: 3, loafers: 3, blazer: 4, heels: 4, coat: 3, boots: 3, cardigan: 3,
};

export interface TypeDefaults { warmth: number; seasons: Season[]; neckline: Neckline; sleeve: SleeveLength; cut: Cut; formality: number }

/** Sensible shape, warmth, season and formality defaults for a garment type */
export function typeDefaults(category: Category, sub: string): TypeDefaults {
  const heavy = sub === "sweater" || sub === "hoodie" || category === "outerwear" || sub === "boots";
  const light = sub === "t-shirt" || sub === "tank top" || sub === "shorts" || sub === "sandals";
  const warmth = sub === "coat" ? 5 : heavy ? 4 : category === "footwear" || category === "accessory" || sub === "polo" ? 2 : light ? 1 : 3;
  const seasons: Season[] = warmth >= 4 ? ["autumn", "winter"] : warmth <= 1 ? ["spring", "summer"] : [];
  const neckline: Neckline = category === "top"
    ? (sub === "shirt" || sub === "polo" ? "collared" : sub === "hoodie" ? "hooded" : sub === "tank top" ? "scoop" : "crew")
    : category === "outerwear" ? "lapel" : "none";
  const sleeve: SleeveLength = category === "top" || category === "outerwear"
    ? (sub === "t-shirt" || sub === "polo" ? "short" : sub === "tank top" || sub === "vest" ? "sleeveless" : "long")
    : "none";
  const cut: Cut = category === "bottom" ? (sub === "skirt" ? "a-line" : "straight") : sub === "dress" ? "a-line" : "none";
  return { warmth, seasons, neckline, sleeve, cut, formality: FORMALITY_BY_SUB[sub] ?? 2 };
}

/** Change a draft's type (one-tap fix), keeping colour, image, fit and pattern. */
export function retypeDraft(d: GarmentItem, category: Category, sub: string): GarmentItem {
  const t = typeDefaults(category, sub);
  const i = d.name.toLowerCase().lastIndexOf(d.subcategory.toLowerCase());
  const name = i >= 0 ? d.name.slice(0, i) + sub + d.name.slice(i + d.subcategory.length) : `${d.color.dominant.name} ${sub}`;
  return {
    ...d,
    name,
    category,
    subcategory: sub,
    shape: { ...d.shape, neckline: t.neckline, sleeve: t.sleeve, cut: t.cut },
    warmth: t.warmth as GarmentItem["warmth"],
    seasons: t.seasons,
    formality: t.formality as Formality,
  };
}

export function analyzeHeuristic(img: ProcessedImage, fileName = ""): GarmentAnalysis {
  const pal = img.palette;
  const dom = pal[0]?.hex ?? "#888888";
  const fam = familyOf(dom);
  const [, , l] = hslOf(dom);

  let category: Category = "top";
  let sub = "t-shirt";
  const kw = KEYWORDS.find(([re]) => re.test(fileName));
  const fash = fashionTypes(img.fashion, 1)[0];
  const trustFashion = !!fash && fash.p >= 0.15;
  const model = guessFromClasses(img.classes);
  const trustModel = trustFashion || (!!model && model.score >= 0.12);
  if (kw) { category = kw[1]; sub = kw[2]; }
  else if (trustFashion) { category = fash.category; sub = fash.sub; }
  else if (trustModel) { category = model!.category; sub = model!.sub; }
  else if (img.aspect < 0.62) { category = "footwear"; sub = "sneakers"; }
  else if (img.aspect > 1.7) { category = fam === "denim" ? "bottom" : "bottom"; sub = fam === "denim" ? "jeans" : "trousers"; }
  else if (img.aspect > 1.35) { category = fam === "denim" ? "bottom" : "onepiece"; sub = fam === "denim" ? "jeans" : "dress"; }
  else if (img.coverage < 0.18 && img.backgroundRemoved) { category = "accessory"; sub = "bag"; }
  else { category = "top"; sub = l < 0.35 || img.busyness > 0.2 ? "sweater" : "t-shirt"; }

  // pattern
  const c2 = contrastOfTop2(pal);
  const PATTERN_WORDS: [RegExp, PatternType][] = [
    [/strip|breton/i, "striped"], [/plaid|tartan|check|flannel/i, "plaid"], [/floral|flower/i, "floral"],
    [/dot/i, "polka-dot"], [/houndstooth/i, "houndstooth"], [/camo/i, "camo"], [/leopard|zebra|snake/i, "animal"],
    [/denim|jean/i, "denim"], [/leather/i, "leather"], [/linen/i, "linen"], [/knit|cable|rib/i, "knit"], [/suede/i, "suede"], [/cord/i, "corduroy"],
  ];
  const { v, h } = img.bands;
  const pr = img.periodicity?.rows ?? 0, pc = img.periodicity?.cols ?? 0;
  let pattern: PatternType = "solid";
  const word = PATTERN_WORDS.find(([re]) => re.test(fileName));
  if (word) pattern = word[1];
  else if (sub === "jeans" || (fam === "denim" && (category === "bottom" || category === "outerwear"))) pattern = "denim";
  else if ((pr > 0.35 && pc > 0.35) || (v >= 6 && h >= 6)) pattern = "plaid";
  else if (pr > 0.4 || pc > 0.4 || v >= 6 || h >= 6) pattern = "striped";
  else if (model?.texture) pattern = model.texture;
  else if (pal.length >= 3 && pal[2].weight > 0.12 && img.busyness > 0.18) pattern = "plaid";
  else if (pal.length >= 2 && pal[1].weight > 0.08 && c2 > 120 && img.busyness > 0.08) pattern = "graphic";
  else if (img.busyness > 0.22) pattern = "knit";

  // fashion model: better at prints and materials than the edge/colour heuristics, worse at fine stripes
  const fp = img.fashion?.pattern?.[0];
  const periodic = pr > 0.4 || pc > 0.4; // measured regular stripes/checks: trust those over the model
  if (fp && !word && !periodic && pattern !== "denim") {
    if (fp.key === "solid" && fp.p >= 0.6) pattern = "solid";
    else if (fp.key !== "solid" && fp.p >= 0.55) pattern = fp.key as PatternType;
  }
  if (category === "top" && !kw && !trustModel && pattern === "striped" && sub === "sweater") sub = "t-shirt";
  const t = typeDefaults(category, sub);
  // sleeve length from the fashion model when it is clear (a long-sleeve polo, a short-sleeve shirt)
  const fs = img.fashion?.sleeve?.[0];
  const sleeve: SleeveLength = (category === "top" || category === "outerwear") && fs && fs.p >= 0.6 && sub !== "hoodie" && sub !== "sweater"
    ? (fs.key as SleeveLength) : t.sleeve;
  // neckline: a turtleneck or v-neck jumper is worth telling apart; hood and collar follow the type
  const fn = img.fashion?.neckline?.[0];
  const neckline: Neckline = category === "top" && fn && fn.p >= 0.6 && (sub === "sweater" || sub === "t-shirt") && (fn.key === "turtleneck" || fn.key === "v-neck")
    ? (fn.key as Neckline) : t.neckline;
  const name = `${nameColor(dom).name} ${sub}`.replace(/^\w/, (c) => c.toUpperCase());
  return {
    name,
    category,
    subcategory: sub,
    dominantColorHex: dom,
    dominantColorName: nameColor(dom).name,
    accentColorHexes: pal.slice(1, 4).filter((p) => p.weight > 0.06).map((p) => p.hex),
    fit: "regular",
    neckline,
    sleeve,
    cut: t.cut,
    highWaisted: false,
    pattern,
    seasons: t.seasons,
    formality: t.formality,
    warmth: t.warmth,
    waterproof: false,
    tags: [],
    confidence: kw ? 0.55 : trustFashion ? Math.min(0.9, 0.35 + fash.p * 0.6) : trustModel ? Math.min(0.85, 0.4 + model!.score * 0.5) : 0.3,
  };
}

// ---------------- Normalise into a GarmentItem draft ----------------

const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, Math.round(n)));
const isHex = (h: string) => /^#?[0-9a-f]{6}$/i.test(h);
const fixHex = (h: string) => (h.startsWith("#") ? h : "#" + h).toLowerCase();
const pick = <T extends string>(v: string, allowed: readonly T[], fb: T): T => (allowed.includes(v as T) ? (v as T) : fb);

export function analysisToDraft(a: GarmentAnalysis, image: string | undefined, source: GarmentItem["aiSource"]): GarmentItem {
  const category = pick(a.category, Object.keys(CATEGORIES) as Category[], "top");
  const subs = CATEGORIES[category] as readonly string[];
  const dom = isHex(a.dominantColorHex) ? fixHex(a.dominantColorHex) : "#888888";
  const color = buildColorCode(dom, (a.accentColorHexes ?? []).filter(isHex).map(fixHex));
  if (a.dominantColorName && source !== "heuristic") color.dominant.name = a.dominantColorName.replace(/^\w/, (c) => c.toUpperCase());
  return {
    id: crypto.randomUUID(),
    name: a.name?.trim() || `${color.dominant.name} ${a.subcategory}`,
    category,
    subcategory: subs.includes(a.subcategory) ? a.subcategory : subs[0],
    color,
    shape: {
      fit: pick(a.fit, FITS, "regular"),
      neckline: pick(a.neckline, NECKLINES, "none"),
      sleeve: pick(a.sleeve, SLEEVES, "none"),
      cut: pick(a.cut, CUTS, "none"),
      highWaisted: !!a.highWaisted,
    },
    pattern: pick(a.pattern, PATTERNS, "solid"),
    seasons: (a.seasons ?? []).filter((s) => SEASONS.includes(s)),
    formality: clamp(a.formality ?? 2, 1, 5) as Formality,
    warmth: clamp(a.warmth ?? 3, 1, 5) as GarmentItem["warmth"],
    waterproof: !!a.waterproof,
    tags: (a.tags ?? []).map((t) => t.toLowerCase().trim()).filter(Boolean).slice(0, 6),
    image,
    favorite: false,
    wearCount: 0,
    availability: "available",
    createdAt: new Date().toISOString(),
    aiSource: source,
  };
}

export async function analyzeGarment(
  img: ProcessedImage, fileName: string, s: AISettings,
): Promise<{ draft: GarmentItem; source: GarmentItem["aiSource"]; warning?: string }> {
  if (s.provider !== "offline") {
    try {
      const a = s.provider === "claude" ? await analyzeWithClaude(img, s) : await analyzeWithGemini(img, s);
      const source = s.provider;
      // trust the AI for semantics, but if its hex is missing use our measured palette
      if (!isHex(a.dominantColorHex) && img.palette[0]) a.dominantColorHex = img.palette[0].hex;
      return { draft: analysisToDraft(a, img.dataUrl, source), source };
    } catch (e) {
      const fb = analyzeHeuristic(img, fileName);
      return {
        draft: analysisToDraft(fb, img.dataUrl, "heuristic"),
        source: "heuristic",
        warning: (e instanceof Error ? e.message : String(e)) + " Used on-device tagging instead.",
      };
    }
  }
  return { draft: analysisToDraft(analyzeHeuristic(img, fileName), img.dataUrl, "heuristic"), source: "heuristic" };
}

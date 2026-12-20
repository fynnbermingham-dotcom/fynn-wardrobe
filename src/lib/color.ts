import type { ColorCode, ColorFamily, ColorTemperature, Swatch, Tier } from "../types";

export type RGB = [number, number, number];

export function hexToRgb(hex: string): RGB {
  const h = hex.replace("#", "");
  const n = parseInt(h.length === 3 ? h.split("").map((c) => c + c).join("") : h.slice(0, 6), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function rgbToHex([r, g, b]: RGB): string {
  return "#" + [r, g, b].map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, "0")).join("");
}

/** h 0-360, s 0-1, l 0-1 */
export function rgbToHsl([r, g, b]: RGB): [number, number, number] {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
  else if (max === g) h = (b - r) / d + 2;
  else h = (r - g) / d + 4;
  return [h * 60, s, l];
}

export function hslOf(hex: string) {
  return rgbToHsl(hexToRgb(hex));
}

/** Perceptual-ish distance (weighted RGB, "redmean") */
export function colorDistance(a: RGB, b: RGB): number {
  const rm = (a[0] + b[0]) / 2;
  const dr = a[0] - b[0], dg = a[1] - b[1], db = a[2] - b[2];
  return Math.sqrt((2 + rm / 256) * dr * dr + 4 * dg * dg + (2 + (255 - rm) / 256) * db * db);
}

// ---------- OKLab (Ottosson 2020): perceptually uniform, used for clustering and naming ----------
export type Lab = [number, number, number];
const lin = (c: number) => { c /= 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
const unlin = (c: number) => 255 * (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);
export function rgbToOklab([r, g, b]: RGB): Lab {
  const R = lin(r), G = lin(g), B = lin(b);
  const l = Math.cbrt(0.4122214708 * R + 0.5363325363 * G + 0.0514459929 * B);
  const m = Math.cbrt(0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B);
  const s = Math.cbrt(0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}
export function oklabToRgb([L, a, b]: Lab): RGB {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    unlin(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s),
    unlin(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
    unlin(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s),
  ].map((v) => Math.max(0, Math.min(255, v))) as RGB;
}
/** ΔE in OKLab, scaled ×100 so 2-3 ≈ just noticeable */
export function deltaE(a: Lab, b: Lab): number {
  return 100 * Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
}
export const chroma = (c: Lab) => Math.hypot(c[1], c[2]);

// Named fashion palette: name, hex, family
const NAMED: [string, string, ColorFamily][] = [
  ["Jet black", "#111111", "black"],
  ["Charcoal", "#36383c", "grey"],
  ["Graphite", "#55585e", "grey"],
  ["Heather grey", "#9a9ca0", "grey"],
  ["Light grey", "#c9cacc", "grey"],
  ["Optic white", "#f7f7f5", "white"],
  ["Off-white", "#e9e9e7", "white"],
  ["Ivory", "#f1ead9", "white"],
  ["Ecru", "#e4dcc6", "beige"],
  ["Oatmeal", "#d6c9ad", "beige"],
  ["Sand", "#cbb48f", "beige"],
  ["Camel", "#b8875a", "brown"],
  ["Tan", "#a87b4f", "brown"],
  ["Cognac", "#8a4a26", "brown"],
  ["Chocolate", "#4b2e20", "brown"],
  ["Espresso", "#2f2019", "brown"],
  ["Khaki", "#a89a6c", "olive"],
  ["Olive", "#5d6033", "olive"],
  ["Army green", "#4b5320", "olive"],
  ["Sage", "#9cae8c", "green"],
  ["Forest green", "#24452f", "green"],
  ["Emerald", "#1f7a4d", "green"],
  ["Mint", "#a8dcc0", "green"],
  ["Teal", "#1f6f74", "teal"],
  ["Navy", "#1c2540", "navy"],
  ["Midnight", "#141a2c", "navy"],
  ["Indigo denim", "#2f4466", "denim"],
  ["Mid-wash denim", "#5675a0", "denim"],
  ["Light-wash denim", "#94acc8", "denim"],
  ["Cobalt", "#2449b8", "blue"],
  ["Royal blue", "#2f56c7", "blue"],
  ["Sky blue", "#8ebee6", "blue"],
  ["Powder blue", "#bcd3ea", "blue"],
  ["Slate blue", "#5b6e8a", "blue"],
  ["Burgundy", "#64182a", "red"],
  ["Wine", "#722f37", "red"],
  ["Cherry red", "#b3122a", "red"],
  ["Tomato", "#dd4a32", "red"],
  ["Rust", "#a84a22", "orange"],
  ["Burnt orange", "#cc5a1e", "orange"],
  ["Tangerine", "#f08a2a", "orange"],
  ["Terracotta", "#c06a4a", "orange"],
  ["Mustard", "#cf9f2a", "yellow"],
  ["Butter yellow", "#f4e08a", "yellow"],
  ["Lemon", "#f2d81c", "yellow"],
  ["Blush", "#ecc2bd", "pink"],
  ["Dusty rose", "#c48b8b", "pink"],
  ["Hot pink", "#e0367f", "pink"],
  ["Fuchsia", "#c21e8c", "pink"],
  ["Lavender", "#b8a8d8", "purple"],
  ["Plum", "#5a2a50", "purple"],
  ["Violet", "#6c3fb0", "purple"],
  ["Silver", "#b9bcc2", "metallic"],
  ["Gold", "#c9a13b", "metallic"],
];

const NAMED_RGB = NAMED.map(([n, hex, f]) => ({ name: n, hex, family: f, rgb: hexToRgb(hex), lab: rgbToOklab(hexToRgb(hex)) }));

export function nameColor(hex: string): { name: string; family: ColorFamily; hex: string } {
  const rgb = hexToRgb(hex);
  const lab = rgbToOklab(rgb);
  const c = chroma(lab);
  // near-neutral: only black/white/grey (but warm low-chroma lights are beige/ecru)
  const achromatic = c < 0.025 || (c < 0.04 && lab[0] < 0.3);
  let best = NAMED_RGB[0], bd = Infinity;
  for (const n of NAMED_RGB) {
    if (n.family === "metallic") continue; // metallics can't be detected from flat color
    if (achromatic && !["black", "white", "grey"].includes(n.family)) continue;
    if (achromatic && c < 0.012 && chroma(n.lab) > 0.02) continue; // a truly neutral white isn't a warm Ivory
    // weight lightness a little less: shading changes L more than hue
    const d = Math.hypot((lab[0] - n.lab[0]) * 0.8, lab[1] - n.lab[1], lab[2] - n.lab[2]);
    if (d < bd) { bd = d; best = n; }
  }
  return { name: best.name, family: best.family, hex };
}

export function familyOf(hex: string): ColorFamily {
  return nameColor(hex).family;
}

export function temperatureOf(hex: string): ColorTemperature {
  const [h, s, l] = hslOf(hex);
  if (s < 0.16 || l < 0.1 || l > 0.94) return "neutral";
  // browns/beiges read warm, navy/denim cool
  if (h < 75 || h >= 330) return "warm";
  if (h >= 75 && h < 160) return s < 0.3 ? "neutral" : "cool"; // olive/khaki low-sat ~ neutral
  return "cool";
}

export function tierOf(v: number, lo: number, hi: number): Tier {
  return v < lo ? "low" : v > hi ? "high" : "medium";
}

export function buildColorCode(dominantHex: string, accentHexes: string[] = []): ColorCode {
  const named = nameColor(dominantHex);
  const [, s, l] = hslOf(dominantHex);
  return {
    dominant: { name: named.name, hex: dominantHex.toLowerCase(), family: named.family },
    accents: accentHexes.slice(0, 3).map((h) => ({ name: nameColor(h).name, hex: h.toLowerCase() })),
    temperature: temperatureOf(dominantHex),
    lightness: tierOf(l, 0.3, 0.7),
    saturation: tierOf(s, 0.2, 0.55),
  };
}

/**
 * K-means palette extraction in OKLab from RGBA pixel data. Transparent pixels (removed
 * background) are ignored. Clusters that are the same hue/chroma but differ only in lightness
 * (the shadowed and lit sides of one fabric) are merged (for neutrals the lit side wins), so folds and
 * shadows don't show up as separate "colors".
 */
export function extractPalette(data: Uint8ClampedArray, k = 6, maxSamples = 7000): { hex: string; weight: number }[] {
  const px: Lab[] = [];
  const total = data.length / 4;
  const step = Math.max(1, Math.floor(total / maxSamples));
  for (let i = 0; i < total; i += step) {
    const o = i * 4;
    if (data[o + 3] < 200) continue;
    px.push(rgbToOklab([data[o], data[o + 1], data[o + 2]]));
  }
  if (px.length === 0) return [{ hex: "#888888", weight: 1 }];
  const d2 = (a: Lab, b: Lab) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;
  // deterministic farthest-point seeding
  const centers: Lab[] = [px[Math.floor(px.length / 2)]];
  while (centers.length < Math.min(k, px.length)) {
    let far = px[0], fd = -1;
    for (let i = 0; i < px.length; i += 5) {
      let d = Infinity;
      for (const c of centers) d = Math.min(d, d2(c, px[i]));
      if (d > fd) { fd = d; far = px[i]; }
    }
    centers.push([...far] as Lab);
  }
  const assign = new Int32Array(px.length);
  for (let it = 0; it < 12; it++) {
    for (let i = 0; i < px.length; i++) {
      let bi = 0, bd = Infinity;
      for (let c = 0; c < centers.length; c++) { const d = d2(px[i], centers[c]); if (d < bd) { bd = d; bi = c; } }
      assign[i] = bi;
    }
    const sums = centers.map(() => [0, 0, 0, 0]);
    for (let i = 0; i < px.length; i++) { const s = sums[assign[i]]; s[0] += px[i][0]; s[1] += px[i][1]; s[2] += px[i][2]; s[3]++; }
    sums.forEach((s, c) => { if (s[3]) centers[c] = [s[0] / s[3], s[1] / s[3], s[2] / s[3]]; });
  }
  const counts = centers.map(() => 0);
  for (let i = 0; i < px.length; i++) counts[assign[i]]++;
  type C = { lab: Lab; weight: number };
  const cl: C[] = centers.map((c, i) => ({ lab: c, weight: counts[i] / px.length })).filter((c) => c.weight > 0.025).sort((a, b) => b.weight - a.weight);
  // merge near-duplicates and shade variants of the same color
  const merged: C[] = [];
  for (const c of cl) {
    const cc = chroma(c.lab);
    const near = merged.find((m) => {
      const mc = chroma(m.lab);
      const dAB = Math.hypot(m.lab[1] - c.lab[1], m.lab[2] - c.lab[2]);
      const dL = Math.abs(m.lab[0] - c.lab[0]);
      if (deltaE(m.lab, c.lab) < 6) return true;
      // shading: similar hue & chroma, lightness within 0.22, both clearly chromatic
      if (mc > 0.04 && cc > 0.04 && dAB < 0.035 && dL < 0.22) return true;
      // neutral shading: folds and the shadowed side of white/grey/black fabric. A shadow on
      // white fabric can be 0.2 darker in OKLab L; black-vs-white stays well apart (~0.7).
      if (mc < 0.03 && cc < 0.03 && dL < 0.25) return true;
      return false;
    });
    if (near) {
      // Shading only ever darkens, so for neutrals the lit side is the true fabric colour:
      // take the lighter cluster when it holds a fair share. Otherwise keep the larger one.
      const neutral = chroma(near.lab) < 0.03 && cc < 0.03;
      if (neutral && c.lab[0] > near.lab[0] && c.weight >= 0.3 * (near.weight + c.weight)) near.lab = [...c.lab] as Lab;
      near.weight += c.weight;
    } else merged.push({ lab: [...c.lab] as Lab, weight: c.weight });
  }
  return merged.sort((a, b) => b.weight - a.weight).map((m) => ({ hex: rgbToHex(oklabToRgb(m.lab)), weight: m.weight }));
}

export function swatchText(s: Swatch) {
  return `${s.name} ${s.hex.toUpperCase()}`;
}

export function readableInk(hex: string): string {
  const [, , l] = hslOf(hex);
  return l > 0.6 ? "#111111" : "#ffffff";
}

export function shade(hex: string, amt: number): string {
  const [r, g, b] = hexToRgb(hex);
  const f = (v: number) => (amt < 0 ? v * (1 + amt) : v + (255 - v) * amt);
  return rgbToHex([f(r), f(g), f(b)]);
}

const NEUTRAL_LADDER = ["Optic white", "Off-white", "Light grey", "Heather grey", "Graphite", "Charcoal", "Jet black"];

export interface ColourOption { hex: string; name: string; current: boolean }

/**
 * One-tap colour fixes for a draft. For whites, greys and blacks (where lighting fools the
 * camera most) offer the measured colour plus the next lighter and darker neutral. Otherwise
 * offer the measured accents, in case the wrong part of the garment came out on top.
 */
export function colourOptions(code: ColorCode): ColourOption[] {
  const dom = code.dominant;
  const cur: ColourOption = { hex: dom.hex, name: dom.name, current: true };
  let i = NEUTRAL_LADDER.indexOf(dom.name);
  if (i < 0 && ["white", "grey", "black"].includes(dom.family)) {
    const L = rgbToOklab(hexToRgb(dom.hex))[0];
    let bd = Infinity;
    NEUTRAL_LADDER.forEach((n, k) => { const d = Math.abs(NAMED_RGB.find((x) => x.name === n)!.lab[0] - L); if (d < bd) { bd = d; i = k; } });
  }
  if (i >= 0) {
    const opt = (k: number): ColourOption | null => {
      const n = NAMED_RGB.find((x) => x.name === NEUTRAL_LADDER[k]);
      return n && n.name !== dom.name ? { hex: n.hex, name: n.name, current: false } : null;
    };
    // a measured "Ivory" or "Light grey" is very often a white: always offer Optic white there
    if (i === 0) return [cur, opt(1), opt(2)].filter((o): o is ColourOption => !!o);
    const lighter = i <= 2 ? opt(0) : opt(i - 1);
    return [lighter, cur, opt(i + 1)].filter((o): o is ColourOption => !!o);
  }
  return [cur, ...code.accents.slice(0, 2).map((a) => ({ hex: a.hex, name: a.name, current: false }))];
}

/** Recolour a garment code with a new dominant colour, keeping the other colours as accents. */
export function withDominant(code: ColorCode, hex: string, fromAccent: boolean): ColorCode {
  const accents = fromAccent
    ? [code.dominant.hex, ...code.accents.map((a) => a.hex).filter((h) => h.toLowerCase() !== hex.toLowerCase())]
    : code.accents.map((a) => a.hex);
  return buildColorCode(hex, accents);
}

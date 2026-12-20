import { chroma, colorDistance, extractPalette, hexToRgb, rgbToOklab, type RGB } from "./color";
import { classify, segmentAt, type ClassScore, type TapPoint } from "./ml";
import { photoCheck, type Verdict } from "./quality";
import type { FashionResult } from "./fashion";

export interface ProcessedImage {
  /** Final framed square image (PNG data URL, transparent bg if removed) */
  dataUrl: string;
  /** Downscaled original as JPEG for sending to a vision model */
  analysisJpeg: string;
  palette: { hex: string; weight: number }[];
  /** Garment bounding box aspect ratio (h / w) */
  aspect: number;
  /** 0..1 how much of the frame the garment fills */
  coverage: number;
  /** Rough texture busyness 0..1 (edge density inside garment) */
  busyness: number;
  /** Alternating color bands counted across the garment (vertical scan, horizontal scan) */
  bands: { v: number; h: number };
  backgroundRemoved: boolean;
  /** How the background was removed */
  maskSource?: "model" | "flood" | "none";
  /** Tap points used for the segmenter (normalised), so the UI can show / refine them */
  taps?: TapPoint[];
  /** Periodicity strength 0..1 of the luminance profile down the rows / across the columns (stripes, checks) */
  periodicity?: { rows: number; cols: number };
  /** ImageNet labels from the on-device classifier, if it ran */
  classes?: ClassScore[] | null;
  /** FashionSigLIP zero-shot scores (type, sleeve, neckline, pattern), when the model is available */
  fashion?: FashionResult | null;
  /** Post-capture quality check */
  quality?: Verdict;
  /** A neutral backdrop with a color cast was used to correct the palette */
  whiteBalanced?: boolean;
  /** linear exposure gain applied to the colours (1 = none) */
  exposureGain?: number;
}

export interface ProcessOptions {
  removeBg: boolean;
  /** use the on-device models (segmenter + classifier) */
  models?: boolean;
  /** user tap points for the segmenter; auto if omitted */
  taps?: TapPoint[];
  outSize?: number;
  /** use the fashion model for the type (default true when models are on) */
  fashion?: boolean;
}

export function readFileAsDataUrl(file: Blob): Promise<string> {
  return new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(r.result as string);
    r.onerror = () => rej(r.error);
    r.readAsDataURL(file);
  });
}

export function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((res, rej) => {
    const img = new Image();
    img.onload = () => res(img);
    img.onerror = () => rej(new Error("Could not read that image. Try a JPEG or PNG."));
    img.src = src;
  });
}

function canvas(w: number, h: number) {
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  const ctx = c.getContext("2d", { willReadFrequently: true })!;
  return { c, ctx };
}

/**
 * Estimate the backdrop color from the image border, then flood-fill from the edges
 * removing pixels close to it. Works well for garments shot on a bed, floor, wall or
 * hanger against a plain-ish background. Returns an alpha mask (0..255).
 */
function backgroundMask(data: Uint8ClampedArray, w: number, h: number): { mask: Uint8ClampedArray; ok: boolean } {
  const border: RGB[] = [];
  const push = (x: number, y: number) => { const o = (y * w + x) * 4; border.push([data[o], data[o + 1], data[o + 2]]); };
  for (let x = 0; x < w; x += 2) { push(x, 0); push(x, 1); push(x, h - 1); push(x, h - 2); }
  for (let y = 0; y < h; y += 2) { push(0, y); push(1, y); push(w - 1, y); push(w - 2, y); }
  // median background color
  const med = (i: number) => border.map((p) => p[i]).sort((a, b) => a - b)[border.length >> 1];
  const bg: RGB = [med(0), med(1), med(2)];
  // how uniform is the border? (spread)
  const dists = border.map((p) => colorDistance(p, bg)).sort((a, b) => a - b);
  const p80 = dists[Math.floor(dists.length * 0.8)];
  const tol = Math.max(38, Math.min(110, p80 * 1.6 + 30));

  const mask = new Uint8ClampedArray(w * h).fill(255);
  const seen = new Uint8Array(w * h);
  const stack: number[] = [];
  for (let x = 0; x < w; x++) { stack.push(x, (h - 1) * w + x); }
  for (let y = 0; y < h; y++) { stack.push(y * w, y * w + w - 1); }
  while (stack.length) {
    const i = stack.pop()!;
    if (seen[i]) continue;
    seen[i] = 1;
    const o = i * 4;
    const d = colorDistance([data[o], data[o + 1], data[o + 2]], bg);
    if (d > tol) continue;
    mask[i] = 0;
    const x = i % w, y = (i / w) | 0;
    if (x > 0) stack.push(i - 1);
    if (x < w - 1) stack.push(i + 1);
    if (y > 0) stack.push(i - w);
    if (y < h - 1) stack.push(i + w);
  }
  // soften the edge: 1px feather
  const soft = new Uint8ClampedArray(mask);
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = y * w + x;
    if (mask[i] === 255) {
      const n = mask[i - 1] + mask[i + 1] + mask[i - w] + mask[i + w];
      if (n < 1020) soft[i] = 150 + n / 10;
    }
  }
  const kept = soft.reduce((a, v) => a + (v > 0 ? 1 : 0), 0) / (w * h);
  // If almost nothing or almost everything was removed, the backdrop wasn't plain: skip removal
  return { mask: soft, ok: kept > 0.06 && kept < 0.93 };
}

/** Median border color and how spread out it is */
function borderStats(data: Uint8ClampedArray, w: number, h: number) {
  const border: RGB[] = [];
  const push = (x: number, y: number) => { const o = (y * w + x) * 4; border.push([data[o], data[o + 1], data[o + 2]]); };
  for (let x = 0; x < w; x += 3) { push(x, 1); push(x, h - 2); }
  for (let y = 0; y < h; y += 3) { push(1, y); push(w - 2, y); }
  const med = (i: number) => border.map((p) => p[i]).sort((a, b) => a - b)[border.length >> 1];
  return [med(0), med(1), med(2)] as RGB;
}

const toLin = (v: number) => { const c = v / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
const toSrgb = (l: number) => 255 * (l <= 0.0031308 ? 12.92 * l : 1.055 * l ** (1 / 2.4) - 0.055);
const luma = (p: RGB) => 0.2126 * toLin(p[0]) + 0.7152 * toLin(p[1]) + 0.0722 * toLin(p[2]);

export interface ColourCorrection {
  /** per-channel 256-entry lookup tables (sRGB in, sRGB out) */
  lut: [Uint8ClampedArray, Uint8ClampedArray, Uint8ClampedArray];
  whiteBalanced: boolean;
  /** linear-light exposure gain applied (1 = none) */
  exposure: number;
}

/**
 * Colour correction against the backdrop, done in linear light.
 *
 * - White balance: if the backdrop is a light, nearly neutral surface (white sheet, wall) with a
 *   slight cast from indoor lighting, scale the channels so it becomes neutral (full strength,
 *   capped at +-15%). Strongly coloured backdrops are left alone.
 * - Exposure: phone cameras meter for mid-grey, so a white shirt on a white sheet comes out
 *   dull grey. If the backdrop is light and neutral AND the garment is not brighter than it
 *   (so the backdrop really can serve as the white reference), brighten until the backdrop
 *   reads as a white sheet. Capped at 1.6x linear (about +25% in sRGB) so a light-grey
 *   bedspread can't turn a grey garment white.
 */
export function colourCorrection(bg: RGB, garmentP95: number | null): ColourCorrection | null {
  const lab = rgbToOklab(bg);
  const c = chroma(lab);
  if (lab[0] < 0.6 || c > 0.035) return null;
  const lin = bg.map(toLin) as [number, number, number];
  const m = (lin[0] + lin[1] + lin[2]) / 3;
  const wb = c >= 0.008;
  const g = lin.map((v) => (wb ? Math.max(0.85, Math.min(1.15, m / Math.max(1e-4, v))) : 1)) as [number, number, number];
  // exposure: target backdrop luminance of a typical white sheet (~sRGB 225 -> linear 0.75)
  let exposure = 1;
  const bgY = luma(bg);
  const garmentBrighter = garmentP95 != null && garmentP95 > bgY * 1.25;
  if (lab[0] >= 0.78 && !garmentBrighter) exposure = Math.max(1, Math.min(1.6, 0.75 / Math.max(1e-4, bgY)));
  if (!wb && exposure < 1.02) return null;
  const lut = g.map((gc) => {
    const t = new Uint8ClampedArray(256);
    for (let v = 0; v < 256; v++) t[v] = Math.round(toSrgb(Math.min(1, toLin(v) * gc * exposure)));
    return t;
  }) as ColourCorrection["lut"];
  return { lut, whiteBalanced: wb, exposure };
}

/** 95th percentile linear luminance of opaque pixels (alpha > 200) */
export function brightLuma(d: Uint8ClampedArray): number | null {
  const hist = new Uint32Array(256);
  let n = 0;
  for (let i = 0; i < d.length; i += 16) {
    if (d[i + 3] < 200) continue;
    const y = 0.2126 * toLin(d[i]) + 0.7152 * toLin(d[i + 1]) + 0.0722 * toLin(d[i + 2]);
    hist[Math.min(255, Math.round(y * 255))]++; n++;
  }
  if (n < 50) return null;
  let acc = 0;
  for (let b = 0; b < 256; b++) { acc += hist[b]; if (acc >= n * 0.95) return b / 255; }
  return 1;
}

/**
 * Normalised autocorrelation peak of a 1-D luminance profile: ~0 for plain fabric,
 * 0.5+ for regular stripes. Lags below 3px and above a third of the length are ignored.
 */
export function periodicStrength(profile: number[]): number {
  const n = profile.length;
  if (n < 24) return 0;
  // detrend with a wide moving average (removes shading / folds)
  const win = Math.max(9, Math.round(n / 6));
  const d: number[] = new Array(n);
  let acc = 0;
  const pre = [0];
  for (let i = 0; i < n; i++) { acc += profile[i]; pre.push(acc); }
  for (let i = 0; i < n; i++) {
    const a = Math.max(0, i - win), b = Math.min(n, i + win + 1);
    d[i] = profile[i] - (pre[b] - pre[a]) / (b - a);
  }
  let v0 = 0;
  for (const x of d) v0 += x * x;
  if (v0 / n < 6) return 0; // almost no luminance variation
  const r: number[] = [];
  const maxLag = Math.floor(n / 3);
  for (let lag = 1; lag <= maxLag; lag++) {
    let s = 0;
    for (let i = 0; i + lag < n; i++) s += d[i] * d[i + lag];
    r.push(s / v0 * (n / (n - lag)));
  }
  // first local maximum after the curve has dipped below zero
  let dipped = false, best = 0;
  for (let k = 2; k < r.length - 1; k++) {
    if (r[k] < 0) dipped = true;
    if (dipped && r[k] > r[k - 1] && r[k] >= r[k + 1] && k + 1 >= 3) { best = Math.max(best, r[k]); }
  }
  return Math.max(0, Math.min(1, best));
}

function luminanceProfiles(data: Uint8ClampedArray, w: number, x0: number, y0: number, x1: number, y1: number) {
  const L = (o: number) => data[o] * 0.299 + data[o + 1] * 0.587 + data[o + 2] * 0.114;
  const bw = x1 - x0 + 1, bh = y1 - y0 + 1;
  const rows: number[] = [], cols: number[] = [];
  // rows: mean over the central 50% of the width (avoids sleeves)
  const cx0 = x0 + Math.round(bw * 0.25), cx1 = x1 - Math.round(bw * 0.25);
  let last = 0;
  for (let y = y0; y <= y1; y++) {
    let s = 0, n = 0;
    for (let x = cx0; x <= cx1; x++) { const o = (y * w + x) * 4; if (data[o + 3] > 200) { s += L(o); n++; } }
    last = n > 3 ? s / n : last; rows.push(last);
  }
  const cy0 = y0 + Math.round(bh * 0.3), cy1 = y1 - Math.round(bh * 0.3);
  last = 0;
  for (let x = x0; x <= x1; x++) {
    let s = 0, n = 0;
    for (let y = cy0; y <= cy1; y++) { const o = (y * w + x) * 4; if (data[o + 3] > 200) { s += L(o); n++; } }
    last = n > 3 ? s / n : last; cols.push(last);
  }
  return { rows, cols };
}

function maskCoverage(mask: Uint8ClampedArray) {
  let k = 0;
  for (let i = 0; i < mask.length; i++) if (mask[i] > 127) k++;
  return k / mask.length;
}

/** Turn the model confidence (0..255) into a crisp alpha with a soft edge band */
function softenModelMask(m: Uint8ClampedArray): Uint8ClampedArray {
  const out = new Uint8ClampedArray(m.length);
  for (let i = 0; i < m.length; i++) {
    const v = m[i] / 255;
    out[i] = v <= 0.35 ? 0 : v >= 0.65 ? 255 : Math.round(((v - 0.35) / 0.3) * 255);
  }
  return out;
}

export async function processGarmentImage(src: string, optsOrRemove: ProcessOptions | boolean, outSizeArg = 720): Promise<ProcessedImage> {
  const opts: ProcessOptions = typeof optsOrRemove === "boolean" ? { removeBg: optsOrRemove, outSize: outSizeArg } : optsOrRemove;
  const outSize = opts.outSize ?? 720;
  const img = await loadImage(src);
  const max = 900;
  const scale = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
  const w = Math.max(1, Math.round(img.naturalWidth * scale));
  const h = Math.max(1, Math.round(img.naturalHeight * scale));
  const { c, ctx } = canvas(w, h);
  ctx.drawImage(img, 0, 0, w, h);
  const analysisJpeg = c.toDataURL("image/jpeg", 0.85);
  let quality: Verdict | undefined;
  try { const q = photoCheck(c, w, h); quality = { ok: q.ok, level: q.level, hint: q.hint }; } catch { /* ignore */ }
  const id = ctx.getImageData(0, 0, w, h);
  const data = id.data;
  const bgColor = borderStats(data, w, h);

  let removed = false;
  let maskSource: ProcessedImage["maskSource"] = "none";
  let taps: TapPoint[] | undefined;
  if (opts.removeBg) {
    const flood = backgroundMask(data, w, h);
    let mask: Uint8ClampedArray | null = null;
    if (opts.models) {
      // auto tap: centroid of the flood-fill foreground if that looked plausible, else the frame centre
      if (opts.taps?.length) taps = opts.taps;
      else {
        let sx = 0, sy = 0, n = 0;
        if (flood.ok) for (let y = 0; y < h; y += 3) for (let x = 0; x < w; x += 3) if (flood.mask[y * w + x] > 200) { sx += x; sy += y; n++; }
        const cx = n ? sx / n / w : 0.5, cy = n ? sy / n / h : 0.5;
        // only trust the centroid if it actually lands on the foreground
        const onFg = n && flood.mask[Math.round(cy * h) * w + Math.round(cx * w)] > 200;
        taps = [onFg ? { x: cx, y: cy } : { x: 0.5, y: 0.5 }];
      }
      const m = await segmentAt(c, taps);
      if (m) {
        const cov = maskCoverage(m);
        if (cov > 0.03 && cov < 0.96) { mask = softenModelMask(m); maskSource = "model"; }
      }
    }
    if (!mask && flood.ok) { mask = flood.mask; maskSource = "flood"; }
    if (mask) {
      for (let i = 0; i < w * h; i++) data[i * 4 + 3] = mask[i];
      removed = true;
    }
  }

  // bounding box of opaque pixels (or the whole frame if nothing removed)
  let x0 = w, y0 = h, x1 = 0, y1 = 0;
  if (removed) {
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (data[(y * w + x) * 4 + 3] > 40) {
        if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      }
    }
    if (x1 < x0) { x0 = 0; y0 = 0; x1 = w - 1; y1 = h - 1; }
  } else {
    x0 = 0; y0 = 0; x1 = w - 1; y1 = h - 1;
  }
  const bw = Math.max(1, x1 - x0 + 1), bh = Math.max(1, y1 - y0 + 1);
  ctx.putImageData(id, 0, 0);

  // palette from garment pixels only (when not removed, sample the center 60%), corrected against a neutral backdrop
  const garmentPx = removed ? data : ctx.getImageData(Math.round(w * 0.2), Math.round(h * 0.2), Math.round(w * 0.6), Math.round(h * 0.6)).data;
  const corr = colourCorrection(bgColor, brightLuma(garmentPx));
  const corrected = (d: Uint8ClampedArray) => {
    if (!corr) return d;
    const [lr, lg, lb] = corr.lut;
    const o = new Uint8ClampedArray(d);
    for (let i = 0; i < o.length; i += 4) { o[i] = lr[o[i]]; o[i + 1] = lg[o[i + 1]]; o[i + 2] = lb[o[i + 2]]; }
    return o;
  };
  const palette = extractPalette(corrected(garmentPx));

  // busyness: fraction of strong luminance edges inside the garment
  let edges = 0, cnt = 0;
  for (let y = y0 + 1; y < y1; y += 2) for (let x = x0 + 1; x < x1; x += 2) {
    const o = (y * w + x) * 4;
    if (data[o + 3] < 200) continue;
    const l = data[o] * 0.3 + data[o + 1] * 0.59 + data[o + 2] * 0.11;
    const o2 = o + 4, o3 = o + w * 4;
    const l2 = data[o2] * 0.3 + data[o2 + 1] * 0.59 + data[o2 + 2] * 0.11;
    const l3 = data[o3] * 0.3 + data[o3 + 1] * 0.59 + data[o3 + 2] * 0.11;
    if (Math.abs(l - l2) + Math.abs(l - l3) > 38) edges++;
    cnt++;
  }

  // stripe / check detection (1): walk through the garment centre and count switches between the two main colors
  const bands = { v: 0, h: 0 };
  if (palette.length >= 2) {
    const a = hexToRgb(palette[0].hex), b = hexToRgb(palette[1].hex);
    if (colorDistance(a, b) > 90) {
      const runs = (pts: [number, number][]) => {
        let last = -1, n = 0, len = 0;
        for (const [x, y] of pts) {
          const o = (y * w + x) * 4;
          if (data[o + 3] < 200) continue;
          const p: RGB = [data[o], data[o + 1], data[o + 2]];
          const da = colorDistance(p, a), db = colorDistance(p, b);
          if (Math.min(da, db) > 120) continue;
          const c = da < db ? 0 : 1;
          len++;
          if (c !== last && len > 2) { n++; last = c; len = 0; } else if (c === last) { /* same band */ } else last = c;
        }
        return n;
      };
      const vx: [number, number][] = [], hy: [number, number][] = [];
      const cxp = Math.round((x0 + x1) / 2), cyp = Math.round(y0 + (y1 - y0) * 0.55);
      for (let y = y0; y <= y1; y++) vx.push([cxp, y]);
      for (let x = x0 + Math.round(bw * 0.25); x <= x1 - Math.round(bw * 0.25); x++) hy.push([x, cyp]);
      bands.v = runs(vx); bands.h = runs(hy);
    }
  }
  // stripe / check detection (2): periodicity of the luminance profile (robust to shading and to tone-on-tone stripes)
  const prof = luminanceProfiles(data, w, x0, y0, x1, y1);
  const periodicity = { rows: periodicStrength(prof.rows), cols: periodicStrength(prof.cols) };

  // frame: square, garment centered with padding
  const { c: out, ctx: octx } = canvas(outSize, outSize);
  const pad = 0.08;
  const fit = (outSize * (1 - pad * 2)) / Math.max(bw, bh);
  const dw = bw * fit, dh = bh * fit;
  if (!removed) {
    // no transparency: cover-crop to square instead
    const s = Math.min(w, h);
    octx.drawImage(c, (w - s) / 2, (h - s) / 2, s, s, 0, 0, outSize, outSize);
  } else {
    octx.imageSmoothingQuality = "high";
    octx.drawImage(c, x0, y0, bw, bh, (outSize - dw) / 2, (outSize - dh) / 2, dw, dh);
  }
  const dataUrl = removed ? out.toDataURL("image/png") : out.toDataURL("image/jpeg", 0.88);

  // On-device classifiers see the garment crop on a plain background like a product shot. A
  // light garment goes on mid-grey instead of white, so a white polo keeps its outline and collar.
  let classes: ClassScore[] | null = null;
  let fashion: FashionResult | null = null;
  if (opts.models) {
    const domL = palette[0] ? rgbToOklab(hexToRgb(palette[0].hex))[0] : 0.5;
    const { c: cc, ctx: cctx } = canvas(256, 256);
    cctx.fillStyle = removed && domL > 0.8 ? "#8a8a8a" : "#ffffff"; cctx.fillRect(0, 0, 256, 256);
    if (removed) {
      const f = 230 / Math.max(bw, bh);
      cctx.drawImage(c, x0, y0, bw, bh, (256 - bw * f) / 2, (256 - bh * f) / 2, bw * f, bh * f);
    } else {
      const s = Math.min(w, h);
      cctx.drawImage(c, (w - s) / 2, (h - s) / 2, s, s, 0, 0, 256, 256);
    }
    if (!__SINGLE__ && opts.fashion !== false) fashion = await import("./fashion").then((m) => m.classifyFashion(cc)).catch(() => null);
    if (!fashion) classes = await classify(cc);
  }

  return {
    dataUrl,
    analysisJpeg,
    palette,
    aspect: bh / bw,
    coverage: (bw * bh) / (w * h),
    busyness: cnt ? edges / cnt : 0,
    bands,
    backgroundRemoved: removed,
    maskSource,
    taps,
    periodicity,
    classes,
    fashion,
    quality,
    whiteBalanced: !!corr?.whiteBalanced,
    exposureGain: corr?.exposure ?? 1,
  };
}

/** Distinctness of the 2nd color vs the first, used for pattern heuristics */
export function contrastOfTop2(p: { hex: string; weight: number }[]): number {
  if (p.length < 2) return 0;
  return colorDistance(hexToRgb(p[0].hex), hexToRgb(p[1].hex));
}

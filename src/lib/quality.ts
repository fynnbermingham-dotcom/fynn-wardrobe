/**
 * Cheap photo-quality checks that run on a small downscaled frame (~5 fps in the live camera,
 * once per uploaded photo). No model needed.
 *
 * - sharpness: variance of the Laplacian of luminance (classic focus measure)
 * - brightness: mean luma 0..255 and the share of clipped highlights / crushed shadows
 * - motion: mean absolute luma difference against the previous frame
 * - subject: how much the centre differs from the border (is something actually framed?)
 */
export interface FrameStats {
  sharpness: number;
  brightness: number;
  clippedHi: number;
  clippedLo: number;
  motion: number;
  subject: number;
}

export function lumaOf(data: Uint8ClampedArray, w: number, h: number): Float32Array {
  const l = new Float32Array(w * h);
  for (let i = 0, o = 0; i < w * h; i++, o += 4) l[i] = data[o] * 0.299 + data[o + 1] * 0.587 + data[o + 2] * 0.114;
  return l;
}

export function frameStats(data: Uint8ClampedArray, w: number, h: number, prev?: Float32Array | null): { stats: FrameStats; luma: Float32Array } {
  const l = lumaOf(data, w, h);
  let sum = 0, hi = 0, lo = 0;
  for (let i = 0; i < l.length; i++) { const v = l[i]; sum += v; if (v > 250) hi++; else if (v < 8) lo++; }
  const mean = sum / l.length;

  // Laplacian variance on the central 80% (edges of the frame are often out of focus / background)
  let ls = 0, ls2 = 0, n = 0;
  const x0 = Math.floor(w * 0.1), x1 = Math.ceil(w * 0.9), y0 = Math.floor(h * 0.1), y1 = Math.ceil(h * 0.9);
  for (let y = Math.max(1, y0); y < Math.min(h - 1, y1); y++) {
    for (let x = Math.max(1, x0); x < Math.min(w - 1, x1); x++) {
      const i = y * w + x;
      const lap = l[i - 1] + l[i + 1] + l[i - w] + l[i + w] - 4 * l[i];
      ls += lap; ls2 += lap * lap; n++;
    }
  }
  const lm = n ? ls / n : 0;
  const sharpness = n ? ls2 / n - lm * lm : 0;

  let motion = 0;
  if (prev && prev.length === l.length) {
    let d = 0;
    for (let i = 0; i < l.length; i += 3) d += Math.abs(l[i] - prev[i]);
    motion = d / Math.ceil(l.length / 3);
  }

  // centre vs border contrast
  let cS = 0, cN = 0, bS = 0, bN = 0;
  for (let y = 0; y < h; y += 2) for (let x = 0; x < w; x += 2) {
    const inC = x > w * 0.3 && x < w * 0.7 && y > h * 0.3 && y < h * 0.7;
    const inB = x < w * 0.08 || x > w * 0.92 || y < h * 0.08 || y > h * 0.92;
    if (inC) { cS += l[y * w + x]; cN++; } else if (inB) { bS += l[y * w + x]; bN++; }
  }
  const subject = Math.abs(cS / Math.max(1, cN) - bS / Math.max(1, bN));

  return { stats: { sharpness, brightness: mean, clippedHi: hi / l.length, clippedLo: lo / l.length, motion, subject }, luma: l };
}

export type Verdict = { ok: boolean; level: "good" | "warn" | "bad"; hint: string };

/**
 * Thresholds are tuned for a frame ~240px on the long side. Sharpness scales roughly with
 * resolution, so callers should analyse at that size.
 */
export function judge(s: FrameStats, live = true): Verdict {
  if (s.brightness < 45 || s.clippedLo > 0.35) return { ok: false, level: "bad", hint: "Too dark. Turn on a light or the torch" };
  if (s.brightness > 235 || s.clippedHi > 0.3) return { ok: false, level: "bad", hint: "Too bright. Avoid direct sun or flash glare" };
  if (live && s.motion > 9) return { ok: false, level: "warn", hint: "Hold still" };
  if (s.sharpness < 25) return { ok: false, level: "bad", hint: live ? "Blurry. Tap to focus or move back a little" : "This photo looks blurry" };
  if (s.sharpness < 60) return { ok: true, level: "warn", hint: live ? "Almost sharp. Hold steady" : "Slightly soft photo" };
  if (s.brightness < 70) return { ok: true, level: "warn", hint: "A bit dark. More light gives truer colors" };
  return { ok: true, level: "good", hint: live ? "Looks good" : "" };
}

/** Analyse a canvas/image at ~240px for a post-capture check. */
export function photoCheck(src: CanvasImageSource, sw: number, sh: number): Verdict & { stats: FrameStats } {
  const s = 240 / Math.max(sw, sh);
  const w = Math.max(1, Math.round(sw * s)), h = Math.max(1, Math.round(sh * s));
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  const ctx = c.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(src, 0, 0, w, h);
  const { stats } = frameStats(ctx.getImageData(0, 0, w, h).data, w, h);
  return { ...judge(stats, false), stats };
}

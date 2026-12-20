/**
 * Marqo-FashionSigLIP (Apache-2.0) on the phone, for garment type and attributes.
 *
 * A fashion-tuned image-text model: instead of a fixed list like ImageNet (which has no polo
 * or hoodie), the photo is compared with text labels ("a polo shirt", "a hoodie", ...). The text
 * side was run once at build time (scripts/fashion/build.py), so the phone only downloads the
 * image encoder (public/ml/fashion/vision.onnx) and a small labels.json. It runs on the CPU
 * via ONNX Runtime Web (WebAssembly; Vite bundles its .wasm into assets/), all served from the
 * app's own origin, so it works offline and nothing leaves the phone.
 */
import type { InferenceSession } from "onnxruntime-web";
import { base, probe, setStatus, withTimeout } from "./ml";

interface LabelRow { key: string; emb: string }
interface LabelFile {
  dim: number; input: string; output: string; size: number; mean: number[]; std: number[];
  logit_scale: number; logit_bias: number; groups: Record<string, LabelRow[]>;
}
interface Loaded { session: InferenceSession; ort: typeof import("onnxruntime-web"); meta: LabelFile; groups: Record<string, { keys: string[]; emb: Float32Array[] }> }

export interface Scored { key: string; p: number }
export interface FashionResult {
  /** "category/sub" keys, best first */
  type: Scored[];
  sleeve: Scored[];
  neckline: Scored[];
  pattern: Scored[];
}

let loadP: Promise<Loaded> | null = null;

function decode(b64: string): Float32Array {
  const bin = atob(b64);
  const u8 = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
  return new Float32Array(u8.buffer);
}

export function loadFashion(): Promise<Loaded> {
  if (!loadP) {
    setStatus("fashion", "loading");
    loadP = (async () => {
      const dir = base() + "fashion/";
      await probe(dir + "vision.onnx");
      const metaRes = await fetch(dir + "labels.json");
      if (!metaRes.ok) throw new Error("labels.json missing");
      const meta = (await metaRes.json()) as LabelFile;
      const ort = await import("onnxruntime-web/wasm");
      // threads need cross-origin isolation, which GitHub Pages doesn't offer
      ort.env.wasm.numThreads = globalThis.crossOriginIsolated ? Math.min(4, navigator.hardwareConcurrency || 2) : 1;
      const session = await ort.InferenceSession.create(dir + "vision.onnx", { executionProviders: ["wasm"], graphOptimizationLevel: "all" });
      const groups: Loaded["groups"] = {};
      for (const [g, rows] of Object.entries(meta.groups)) groups[g] = { keys: rows.map((r) => r.key), emb: rows.map((r) => decode(r.emb)) };
      return { session, ort: ort as unknown as Loaded["ort"], meta, groups };
    })();
    loadP.then(() => setStatus("fashion", "ready"), (e) => { console.warn("[fynn] fashion model unavailable", e); loadP = null; setStatus("fashion", "failed"); });
  }
  return loadP;
}

/** Image -> normalised NCHW float tensor data (squash to size x size, (x/255 - mean)/std) */
function pixels(src: HTMLCanvasElement, m: LabelFile): Float32Array {
  const c = document.createElement("canvas");
  c.width = c.height = m.size;
  const ctx = c.getContext("2d", { willReadFrequently: true })!;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(src, 0, 0, m.size, m.size);
  const d = ctx.getImageData(0, 0, m.size, m.size).data;
  const n = m.size * m.size;
  const out = new Float32Array(3 * n);
  for (let i = 0; i < n; i++) for (let ch = 0; ch < 3; ch++) out[ch * n + i] = (d[i * 4 + ch] / 255 - m.mean[ch]) / m.std[ch];
  return out;
}

export function scoreGroup(img: Float32Array, g: { keys: string[]; emb: Float32Array[] }, scale: number): Scored[] {
  const logits = g.emb.map((e) => { let s = 0; for (let i = 0; i < e.length; i++) s += e[i] * img[i]; return s * scale; });
  const mx = Math.max(...logits);
  const ex = logits.map((l) => Math.exp(l - mx));
  const sum = ex.reduce((a, b) => a + b, 0);
  return g.keys.map((key, i) => ({ key, p: ex[i] / sum })).sort((a, b) => b.p - a.p);
}

/**
 * Classify a garment crop (already on a plain background). Returns null if the model isn't
 * available (preview sandbox, old browser, download failed or still running past the timeout).
 */
export async function classifyFashion(canvas: HTMLCanvasElement, timeoutMs = 25000): Promise<FashionResult | null> {
  let L: Loaded;
  try { L = await withTimeout(loadFashion(), timeoutMs); } catch { return null; }
  try {
    const { ort, session, meta, groups } = L;
    const t = new ort.Tensor("float32", pixels(canvas, meta), [1, 3, meta.size, meta.size]);
    const out = await session.run({ [meta.input]: t });
    const raw = out[meta.output].data as Float32Array;
    let nrm = 0;
    for (let i = 0; i < raw.length; i++) nrm += raw[i] * raw[i];
    nrm = Math.sqrt(nrm) || 1;
    const v = new Float32Array(raw.length);
    for (let i = 0; i < raw.length; i++) v[i] = raw[i] / nrm;
    const sc = meta.logit_scale;
    const r = (g: string) => (groups[g] ? scoreGroup(v, groups[g], sc) : []);
    return { type: r("type"), sleeve: r("sleeve"), neckline: r("neckline"), pattern: r("pattern") };
  } catch (e) {
    console.warn("[fynn] fashion classify failed", e);
    return null;
  }
}

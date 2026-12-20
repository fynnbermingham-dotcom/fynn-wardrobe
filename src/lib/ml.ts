/**
 * On-device vision models (no API key, nothing leaves the phone).
 *
 * - MediaPipe Interactive Segmenter v2 ("MagicTouch", Apache-2.0): cuts the garment out from
 *   one or more tap points. The image is encoded once, so extra taps are cheap.
 * - MediaPipe Image Classifier with EfficientNet-Lite0 int8 (ImageNet, Apache-2.0): recognises
 *   jeans, sneakers, cardigans, trench coats, bags, sunglasses... and is mapped onto Fynn's
 *   categories in vision.ts.
 *
 * Model files and the WASM runtime are served from the app's own origin (public/ml/), so they
 * work offline once cached by the service worker and inside sandboxed previews that block
 * other hosts. Everything is loaded lazily and any failure falls back to the heuristics.
 */
import type { ImageClassifier, InteractiveSegmenter } from "@mediapipe/tasks-vision";

type Vision = typeof import("@mediapipe/tasks-vision");

export const base = () => new URL("ml/", document.baseURI).href;

let visionP: Promise<{ mp: Vision; fileset: Awaited<ReturnType<Vision["FilesetResolver"]["forVisionTasks"]>> }> | null = null;
let segP: Promise<InteractiveSegmenter> | null = null;
let clsP: Promise<ImageClassifier> | null = null;

export type ModelStatus = "idle" | "loading" | "ready" | "failed";
const status: Record<"segmenter" | "classifier" | "fashion", ModelStatus> = { segmenter: "idle", classifier: "idle", fashion: "idle" };
const listeners = new Set<() => void>();
export function modelStatus() { return { ...status }; }
export function onModelStatus(fn: () => void) { listeners.add(fn); return () => { listeners.delete(fn); }; }
export function setStatus(k: keyof typeof status, s: ModelStatus) { status[k] = s; listeners.forEach((f) => f()); }

function vision() {
  if (!visionP) {
    visionP = (async () => {
      // fail fast where the runtime isn't served (sandboxed previews); the loader would otherwise hang
      await probe(base() + "wasm/vision_wasm_internal.wasm");
      const mp = await import("@mediapipe/tasks-vision");
      // Explicit fileset: we ship only the SIMD build (supported by every browser that has WebAssembly SIMD: Safari 16.4+, Chrome 91+)
      const fileset = { wasmLoaderPath: base() + "wasm/vision_wasm_internal.js", wasmBinaryPath: base() + "wasm/vision_wasm_internal.wasm" };
      return { mp, fileset };
    })();
    visionP.catch(() => { visionP = null; });
  }
  return visionP;
}

export function loadSegmenter(): Promise<InteractiveSegmenter> {
  if (!segP) {
    setStatus("segmenter", "loading");
    segP = (async () => {
      await probe(base() + "interactive_segmentation.task");
      const { mp, fileset } = await vision();
      return mp.InteractiveSegmenter.createFromOptions(fileset, {
        baseOptions: { modelAssetPath: base() + "interactive_segmentation.task", delegate: "CPU" },
      });
    })();
    segP.then(() => setStatus("segmenter", "ready"), () => { segP = null; setStatus("segmenter", "failed"); });
  }
  return segP;
}

export function loadClassifier(): Promise<ImageClassifier> {
  if (!clsP) {
    setStatus("classifier", "loading");
    clsP = (async () => {
      await probe(base() + "efficientnet_lite0_int8.tflite");
      const { mp, fileset } = await vision();
      return mp.ImageClassifier.createFromOptions(fileset, {
        baseOptions: { modelAssetPath: base() + "efficientnet_lite0_int8.tflite", delegate: "CPU" },
        maxResults: 12,
        scoreThreshold: 0.005,
        runningMode: "IMAGE",
      });
    })();
    clsP.then(() => setStatus("classifier", "ready"), () => { clsP = null; setStatus("classifier", "failed"); });
  }
  return clsP;
}

/** Start downloading models in the background (e.g. when the add sheet opens). */
export function warmUp(segment: boolean) {
  // the fashion model replaces the ImageNet classifier; the classifier is only fetched if it fails
  if (__SINGLE__) loadClassifier().catch(() => {}); // single-file preview: no fashion model
  else import("./fashion").then((f) => f.loadFashion()).catch(() => loadClassifier().catch(() => {}));
  if (segment) loadSegmenter().catch(() => {});
}

export interface TapPoint { x: number; y: number; negative?: boolean }

let lastImage: unknown = null;

/**
 * Segment the object under the given normalised tap points. Returns a 0..255 alpha mask of
 * size w×h (the canvas size), or null if the model isn't available.
 */
export async function segmentAt(canvas: HTMLCanvasElement, taps: TapPoint[], timeoutMs = 20000): Promise<Uint8ClampedArray | null> {
  let seg: InteractiveSegmenter;
  try {
    seg = await withTimeout(loadSegmenter(), timeoutMs);
  } catch {
    return null;
  }
  try {
    if (lastImage !== canvas) { seg.setImage(canvas); lastImage = canvas; }
    // BrushMode is a type-only enum in the package: 1 = POSITIVE, 2 = NEGATIVE
    const strokes = taps.map((t) => ({
      brushMode: (t.negative ? 2 : 1) as unknown as import("@mediapipe/tasks-vision").BrushMode,
      point: [{ x: t.x, y: t.y }],
      isCompleted: true,
    }));
    const mask = seg.segment(strokes);
    const w = canvas.width, h = canvas.height;
    let out: Uint8ClampedArray;
    const mw = mask.width, mh = mask.height;
    const src = mask.getAsFloat32Array();
    let mx = 0; for (let i = 0; i < src.length; i += 97) mx = Math.max(mx, src[i]);
    const scale = mx > 1.5 ? 1 : 255;
    if (mw === w && mh === h) {
      out = new Uint8ClampedArray(w * h);
      for (let i = 0; i < w * h; i++) out[i] = src[i] * scale;
    } else {
      out = new Uint8ClampedArray(w * h);
      for (let y = 0; y < h; y++) {
        const sy = Math.min(mh - 1, Math.floor((y / h) * mh));
        for (let x = 0; x < w; x++) out[y * w + x] = src[sy * mw + Math.min(mw - 1, Math.floor((x / w) * mw))] * scale;
      }
    }
    mask.close();
    return out;
  } catch (e) {
    console.warn("[fynn] segmenter failed", e);
    lastImage = null;
    return null;
  }
}

export interface ClassScore { label: string; score: number }

export async function classify(canvas: HTMLCanvasElement, timeoutMs = 15000): Promise<ClassScore[] | null> {
  try {
    const cls = await withTimeout(loadClassifier(), timeoutMs);
    const r = cls.classify(canvas);
    return (r.classifications[0]?.categories ?? []).map((c) => ({ label: c.categoryName || c.displayName, score: c.score }));
  } catch (e) {
    console.warn("[fynn] classifier failed", e);
    return null;
  }
}

export async function probe(url: string) {
  const r = await fetch(url, { method: "HEAD" });
  if (!r.ok) throw new Error(`model file missing: ${url}`);
}

export function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  return new Promise((res, rej) => {
    const t = setTimeout(() => rej(new Error("timeout")), ms);
    p.then((v) => { clearTimeout(t); res(v); }, (e) => { clearTimeout(t); rej(e); });
  });
}

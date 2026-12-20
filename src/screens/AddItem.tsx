import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useStore } from "../store";
import { CATEGORY_LABEL, FORMALITY_LABEL, type GarmentItem } from "../types";
import { processGarmentImage, readFileAsDataUrl } from "../lib/image";
import { modelStatus, onModelStatus, warmUp, type TapPoint } from "../lib/ml";
import { frameStats, judge, type Verdict } from "../lib/quality";
import { analysisToDraft, analyzeGarment, analyzeHeuristic, retypeDraft, typeAlternatives, type TypeOption } from "../lib/vision";
import { colourOptions, withDominant } from "../lib/color";
import { logCorrection } from "../lib/corrections";
import { ItemEditor } from "../components/ItemEditor";
import { Badge, Button, Chip, Icon, IconButton, ItemVisual, Sheet, Swatch, Toggle, cx } from "../components/ui";

interface Entry {
  key: string;
  fileName: string;
  src: string; // original data URL
  status: "processing" | "analyzing" | "ready" | "error";
  draft?: GarmentItem;
  warning?: string;
  error?: string;
  bgRemoved?: boolean;
  maskSource?: "model" | "flood" | "none";
  taps?: TapPoint[];
  quality?: Verdict;
  recognised?: boolean;
  /** other likely garment types, offered as one-tap fixes */
  alternatives?: TypeOption[];
  open?: boolean;
}

/** The current type plus up to two other likely types, current first */
function typeChoices(e: Entry): TypeOption[] {
  if (!e.draft || !e.alternatives?.length) return [];
  const cur = { category: e.draft.category, sub: e.draft.subcategory, p: 1 };
  const rest = e.alternatives.filter((a) => !(a.category === cur.category && a.sub === cur.sub));
  return [cur, ...rest].slice(0, 3);
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1).replace(/-/g, " ");

export function providerLabel(ai: { provider: string; claudeModel: string; geminiModel: string; claudeKey: string; geminiKey: string }) {
  if (ai.provider === "claude" && ai.claudeKey) return `Claude · ${ai.claudeModel.replace("claude-", "").replace(/-/g, " ")}`;
  if (ai.provider === "gemini" && ai.geminiKey) return `Gemini · ${ai.geminiModel.replace("gemini-", "")}`;
  return (ai as { onDeviceModels?: boolean }).onDeviceModels === false ? "Quick on-device tagging" : "On-device AI · no key";
}

export function AddItem({ open, onClose, onSetup }: { open: boolean; onClose: () => void; onSetup: () => void }) {
  const { ai, setAI, addItems, toast } = useStore();
  const [entries, setEntries] = useState<Entry[]>([]);
  const [camOpen, setCamOpen] = useState(false);
  const [drag, setDrag] = useState(false);
  const camInput = useRef<HTMLInputElement>(null);
  const libInput = useRef<HTMLInputElement>(null);
  const queue = useRef<Promise<void>>(Promise.resolve());

  const patch = (key: string, p: Partial<Entry>) => setEntries((es) => es.map((e) => (e.key === key ? { ...e, ...p } : e)));

  const [mStat, setMStat] = useState(modelStatus());
  useEffect(() => onModelStatus(() => setMStat(modelStatus())), []);
  // in sandboxed previews the model files can't be served: fall back quietly
  const models = ai.onDeviceModels !== false && !(mStat.segmenter === "failed" && mStat.classifier === "failed");
  useEffect(() => { if (open && models) warmUp(ai.removeBackground); }, [open, models, ai.removeBackground]);

  const runOne = useCallback(async (key: string, src: string, fileName: string, removeBg: boolean, taps?: TapPoint[]) => {
    try {
      patch(key, { status: "processing" });
      const img = await processGarmentImage(src, { removeBg, models, taps });
      patch(key, { status: "analyzing", bgRemoved: img.backgroundRemoved, maskSource: img.maskSource, taps: img.taps, quality: img.quality });
      const { draft, warning } = await analyzeGarment(img, fileName, ai);
      const recognised = (!!img.fashion || !!img.classes?.length) && (draft.aiSource === "heuristic");
      patch(key, { status: "ready", draft, warning, recognised, alternatives: typeAlternatives(img) });
    } catch (e) {
      patch(key, { status: "error", error: e instanceof Error ? e.message : String(e) });
    }
  }, [ai, models]);
  const [refine, setRefine] = useState<Entry | null>(null);

  const addSources = useCallback((list: { src: string; name: string }[]) => {
    const fresh = list.map((l) => ({ key: crypto.randomUUID(), fileName: l.name, src: l.src, status: "processing" as const }));
    setEntries((es) => [...es, ...fresh]);
    // process sequentially (keeps phones responsive and respects API rate limits)
    for (const f of fresh) queue.current = queue.current.then(() => runOne(f.key, f.src, f.fileName, ai.removeBackground));
  }, [runOne, ai.removeBackground]);

  const onFiles = async (files: FileList | File[] | null) => {
    if (!files) return;
    const arr = Array.from(files).filter((f) => f.type.startsWith("image/") || /\.(heic|heif)$/i.test(f.name));
    if (!arr.length) { toast("Those files aren't images"); return; }
    const srcs = await Promise.all(arr.map(async (f) => ({ src: await readFileAsDataUrl(f), name: f.name })));
    addSources(srcs);
  };

  const addManual = () => {
    const h = analyzeHeuristic({ dataUrl: "", analysisJpeg: "", palette: [{ hex: "#1c2540", weight: 1 }], aspect: 1, coverage: 0.5, busyness: 0, bands: { v: 0, h: 0 }, backgroundRemoved: false });
    const d = analysisToDraft({ ...h, name: "New item" }, undefined, "manual");
    setEntries((es) => [...es, { key: d.id, fileName: "", src: "", status: "ready", draft: d, open: true }]);
  };

  const ready = entries.filter((e) => e.status === "ready" && e.draft);
  const busy = entries.some((e) => e.status === "processing" || e.status === "analyzing");

  const saveAll = () => {
    addItems(ready.map((e) => e.draft!));
    toast(`Added ${ready.length} item${ready.length > 1 ? "s" : ""} to your closet`);
    setEntries((es) => es.filter((e) => !(e.status === "ready" && e.draft)));
    if (entries.length === ready.length) onClose();
  };

  // Drafts stay in the queue when the sheet closes, so nothing is lost.
  const close = onClose;

  return (
    <Sheet
      open={open}
      onClose={close}
      wide
      title="Add to closet"
      footer={entries.length ? (
        <>
          <Button variant="ghost" onClick={() => setEntries([])} className="mr-auto">Clear</Button>
          <Button variant="accent" onClick={saveAll} disabled={!ready.length}>
            <Icon name="check" /> Save {ready.length || ""} {ready.length === 1 ? "item" : "items"}{busy ? " so far" : ""}
          </Button>
        </>
      ) : undefined}
    >
      {/* capture options */}
      <div
        onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => { e.preventDefault(); setDrag(false); onFiles(e.dataTransfer.files); }}
        className={cx("rounded-[24px] border-2 border-dashed p-4 sm:p-5 transition-colors", drag ? "border-ink bg-surface" : "border-line")}
      >
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <CaptureBtn icon="camera" title="Take photo" sub="Rear camera" onClick={() => camInput.current?.click()} accent />
          <CaptureBtn icon="bolt" title="Rapid capture" sub="Shoot many in a row" onClick={() => setCamOpen(true)} />
          <CaptureBtn icon="image" title="Photo library" sub="Select multiple" onClick={() => libInput.current?.click()} />
          <CaptureBtn icon="edit" title="No photo" sub="Tag by hand" onClick={addManual} />
        </div>
        <p className="hidden md:block text-center text-[13px] text-muted mt-3">or drop images anywhere here for batch upload</p>
        <input ref={camInput} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => { onFiles(e.target.files); e.target.value = ""; }} />
        <input ref={libInput} type="file" accept="image/*" multiple className="hidden" onChange={(e) => { onFiles(e.target.files); e.target.value = ""; }} />
      </div>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-3">
        <button type="button" onClick={onSetup} className="inline-flex items-center gap-2 text-[13px] text-muted hover:text-ink">
          <span className={cx("w-2 h-2 rounded-full", (ai.provider !== "offline" && (ai.claudeKey || ai.geminiKey)) || ai.onDeviceModels !== false ? "bg-[#2fb36b]" : "bg-muted")} />
          {providerLabel(ai)} · change
        </button>
        <div className="ml-auto w-full sm:w-auto"><Toggle on={ai.removeBackground} onChange={(v) => setAI({ removeBackground: v })} label={<span className="text-[13px] mr-2">Clean background & frame</span>} /></div>
      </div>

      {/* queue */}
      {entries.length > 0 && (
        <ul className="mt-4 space-y-3">
          {entries.map((e) => (
            <li key={e.key} className="rounded-[22px] border border-line overflow-hidden animate-rise">
              <div className="flex gap-3 sm:gap-4 p-3">
                <div className="card-tile w-24 h-28 sm:w-28 sm:h-32 rounded-2xl shrink-0 p-2 relative overflow-hidden">
                  {e.draft ? <ItemVisual item={e.draft} /> : e.src ? <img src={e.src} alt="" className="w-full h-full object-cover rounded-xl opacity-60" /> : null}
                  {(e.status === "processing" || e.status === "analyzing") && <div className="absolute inset-0 scan" />}
                </div>
                <div className="min-w-0 flex-1">
                  {e.status === "processing" && <Status text={models && ai.removeBackground ? "Cutting out the garment on-device…" : "Cleaning up the photo…"} />}
                  {e.status === "analyzing" && <Status text={`Reading color, shape and pattern${ai.provider !== "offline" ? ` with ${ai.provider === "claude" ? "Claude" : "Gemini"}` : ""}…`} />}
                  {e.status === "error" && (
                    <div>
                      <p className="text-warn text-[15px]">{e.error}</p>
                      <div className="mt-2 flex gap-2">
                        <Button variant="outline" className="h-9 text-sm" onClick={() => runOne(e.key, e.src, e.fileName, ai.removeBackground)}>Retry</Button>
                        <Button variant="ghost" className="h-9 text-sm" onClick={() => setEntries((es) => es.filter((x) => x.key !== e.key))}>Remove</Button>
                      </div>
                    </div>
                  )}
                  {e.status === "ready" && e.draft && (
                    <>
                      <div className="flex items-start gap-2">
                        <input
                          className="font-medium text-[16px] bg-transparent outline-none border-b border-transparent focus:border-line w-full min-w-0"
                          value={e.draft.name}
                          aria-label="Item name"
                          onChange={(ev) => patch(e.key, { draft: { ...e.draft!, name: ev.target.value } })}
                        />
                        <IconButton name="close" label="Discard" onClick={() => setEntries((es) => es.filter((x) => x.key !== e.key))} className="!w-9 !h-9 -mt-1 shrink-0" />
                      </div>
                      <div className="flex items-center gap-1.5 mt-1.5">
                        <Swatch hex={e.draft.color.dominant.hex} size="w-6 h-6" />
                        {e.draft.color.accents.map((a, i) => <Swatch key={i} hex={a.hex} size="w-5 h-5" title={a.name} />)}
                        <span className="text-[13px] text-muted ml-1 truncate">{e.draft.color.dominant.name} · {e.draft.color.dominant.hex.toUpperCase()} · {e.draft.color.temperature}</span>
                      </div>
                      <div className="flex flex-wrap gap-1.5 mt-2">
                        <Badge>{CATEGORY_LABEL[e.draft.category]} · {cap(e.draft.subcategory)}</Badge>
                        <Badge>{cap(e.draft.shape.fit)}</Badge>
                        <Badge>{cap(e.draft.pattern)}</Badge>
                        {e.draft.shape.cut !== "none" && <Badge>{cap(e.draft.shape.cut)}</Badge>}
                        <Badge>{e.draft.seasons.length ? e.draft.seasons.map(cap).join("/") : "All-season"}</Badge>
                        <Badge>{FORMALITY_LABEL[e.draft.formality]}</Badge>
                      </div>
                      {typeChoices(e).length > 1 && (
                        <div className="flex flex-wrap items-center gap-1.5 mt-2.5" role="group" aria-label="Fix the garment type">
                          <span className="text-[12px] text-muted mr-0.5">Type</span>
                          {typeChoices(e).map((o) => {
                            const active = o.category === e.draft!.category && o.sub === e.draft!.subcategory;
                            return (
                              <Chip key={o.category + o.sub} active={active} className="!h-7 !px-2.5 !gap-1 !text-[12px]" onClick={() => {
                                if (active) return;
                                logCorrection({ kind: "type", from: `${e.draft!.category}/${e.draft!.subcategory}`, to: `${o.category}/${o.sub}`, source: e.draft!.aiSource });
                                patch(e.key, { draft: retypeDraft(e.draft!, o.category, o.sub) });
                              }}>{cap(o.sub)}</Chip>
                            );
                          })}
                        </div>
                      )}
                      {colourOptions(e.draft.color).length > 1 && (
                        <div className="flex flex-wrap items-center gap-1.5 mt-1.5" role="group" aria-label="Fix the main colour">
                          <span className="text-[12px] text-muted mr-0.5">Colour</span>
                          {colourOptions(e.draft.color).map((o) => (
                            <Chip key={o.hex + o.name} active={o.current} className="!h-7 !px-2.5 !gap-1 !text-[12px]" onClick={() => {
                              if (o.current) return;
                              const d = e.draft!;
                              const fromAccent = d.color.accents.some((a) => a.hex.toLowerCase() === o.hex.toLowerCase());
                              const color = withDominant(d.color, o.hex, fromAccent);
                              const name = d.name.toLowerCase().startsWith(d.color.dominant.name.toLowerCase())
                                ? color.dominant.name + d.name.slice(d.color.dominant.name.length) : d.name;
                              logCorrection({ kind: "colour", from: `${d.color.dominant.name} ${d.color.dominant.hex}`, to: o.name, source: d.aiSource });
                              patch(e.key, { draft: { ...d, color, name } });
                            }}><Swatch hex={o.hex} size="w-3.5 h-3.5" />{o.name}</Chip>
                          ))}
                        </div>
                      )}
                      {e.warning && <p className="text-[12px] text-warn mt-2">{e.warning}</p>}
                      {e.quality && e.quality.level !== "good" && e.quality.hint && <p className="text-[12px] text-warn mt-2">{e.quality.hint}. A retake gives cleaner cutouts and truer colors.</p>}
                      {e.draft.aiSource === "heuristic" && !e.warning && <p className="text-[12px] text-muted mt-2">{e.recognised ? "Tagged on-device by the built-in models. Wrong type or colour? Tap the right one above." : "Quick on-device guess: check category and pattern."}</p>}
                      <div className="flex flex-wrap gap-2 mt-2.5">
                        <button type="button" onClick={() => patch(e.key, { open: !e.open })} className="text-[13px] font-medium underline underline-offset-4">{e.open ? "Hide editor" : "Review & edit tags"}</button>
                        {e.src && models && mStat.segmenter !== "failed" && (
                          <button type="button" className="text-[13px] text-muted underline underline-offset-4" onClick={() => setRefine(e)}>
                            {e.bgRemoved ? "Fix cutout" : "Tap to cut out"}
                          </button>
                        )}
                        {e.src && (
                          <button type="button" className="text-[13px] text-muted underline underline-offset-4" onClick={() => runOne(e.key, e.src, e.fileName, !e.bgRemoved)}>
                            {e.bgRemoved ? "Keep original background" : "Try background removal"}
                          </button>
                        )}
                      </div>
                    </>
                  )}
                </div>
              </div>
              {e.open && e.draft && (
                <div className="border-t border-line p-4 bg-surface/40">
                  <ItemEditor item={e.draft} onChange={(p) => patch(e.key, { draft: { ...e.draft!, ...p } })} />
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      {entries.length === 0 && (
        <div className="mt-6 grid sm:grid-cols-3 gap-4 text-[14px]">
          {[
            ["1", "Lay it flat", "Shoot on a plain floor, bed or wall. Fynn lifts the garment off the background and frames it."],
            ["2", "Auto-coded", "Category, hex colors, fit, neckline, pattern, season and formality are filled in for you."],
            ["3", "Tweak & save", "Every tag stays editable, before or after saving."],
          ].map(([n, t, d]) => (
            <div key={n} className="rounded-2xl bg-surface p-4">
              <div className="font-display text-3xl leading-none mb-2">{n}</div>
              <div className="font-medium">{t}</div>
              <p className="text-muted mt-1">{d}</p>
            </div>
          ))}
        </div>
      )}

      <RapidCamera open={camOpen} onClose={() => setCamOpen(false)} onShot={(src) => addSources([{ src, name: "camera.jpg" }])} onFallback={() => camInput.current?.click()}
        auto={!!ai.autoCapture} setAuto={(v) => setAI({ autoCapture: v })} />
      {refine && (
        <CutoutRefiner
          entry={refine}
          onClose={() => setRefine(null)}
          onApply={(taps) => { const r = refine; setRefine(null); runOne(r.key, r.src, r.fileName, true, taps); }}
        />
      )}
    </Sheet>
  );
}

function Status({ text }: { text: string }) {
  return (
    <div className="flex items-center gap-2 text-[15px] pt-1">
      <span className="w-4 h-4 rounded-full border-2 border-ink border-t-transparent animate-spin" />
      {text}
    </div>
  );
}

function CaptureBtn({ icon, title, sub, onClick, accent }: { icon: string; title: string; sub: string; onClick: () => void; accent?: boolean }) {
  return (
    <button type="button" onClick={onClick} className={cx("rounded-2xl p-3.5 text-left min-h-[96px] flex flex-col justify-between transition active:scale-[.97]", accent ? "bg-accent text-black" : "bg-surface hover:bg-line/60")}>
      <Icon name={icon} className="w-6 h-6" />
      <span>
        <span className="block font-medium text-[15px] leading-tight">{title}</span>
        <span className={cx("block text-[12px]", accent ? "text-black/70" : "text-muted")}>{sub}</span>
      </span>
    </button>
  );
}

type TorchTrack = Omit<MediaStreamTrack, "getCapabilities"> & { getCapabilities?: () => MediaTrackCapabilities & { torch?: boolean } };

/**
 * Live camera for shooting several items in a row, with a quality coach:
 * sharpness (variance of Laplacian), exposure and steadiness are checked ~5×/s on a 240px
 * frame, the guide frame turns green when the shot is good, optional auto-capture fires once
 * the frame has been sharp and steady for a moment, and a torch toggle appears where the
 * browser exposes one.
 */
function RapidCamera({ open, onClose, onShot, onFallback, auto, setAuto }: {
  open: boolean; onClose: () => void; onShot: (src: string) => void; onFallback: () => void; auto: boolean; setAuto: (v: boolean) => void;
}) {
  const video = useRef<HTMLVideoElement>(null);
  const track = useRef<TorchTrack | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [count, setCount] = useState(0);
  const [flash, setFlash] = useState(false);
  const [verdict, setVerdict] = useState<Verdict | null>(null);
  const [torch, setTorch] = useState<boolean | null>(null); // null = not supported
  const [steady, setSteady] = useState(0); // 0..1 progress toward auto-capture
  const goodSince = useRef(0);
  const armed = useRef(true); // must see the scene change between auto shots
  const lastShotLuma = useRef<Float32Array | null>(null);
  const autoRef = useRef(auto);
  autoRef.current = auto;

  useEffect(() => {
    if (!open) return;
    let stream: MediaStream | null = null;
    let timer = 0;
    let prev: Float32Array | null = null;
    setErr(null); setCount(0); setVerdict(null); setTorch(null);
    const small = document.createElement("canvas");
    const sctx = small.getContext("2d", { willReadFrequently: true })!;
    (async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw new Error("no camera api");
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" }, width: { ideal: 1920 }, height: { ideal: 1920 } }, audio: false });
        const t = stream.getVideoTracks()[0] as unknown as TorchTrack;
        track.current = t;
        try { if (t.getCapabilities?.().torch) setTorch(false); } catch { /* no torch */ }
        if (video.current) { video.current.srcObject = stream; await video.current.play().catch(() => {}); }
        const tick = () => {
          const v = video.current;
          if (v && v.videoWidth) {
            const sc = 240 / Math.max(v.videoWidth, v.videoHeight);
            const w = Math.round(v.videoWidth * sc), h = Math.round(v.videoHeight * sc);
            if (small.width !== w) { small.width = w; small.height = h; }
            sctx.drawImage(v, 0, 0, w, h);
            const { stats, luma } = frameStats(sctx.getImageData(0, 0, w, h).data, w, h, prev);
            prev = luma;
            const vd = judge(stats, true);
            setVerdict(vd);
            // re-arm auto capture once the scene differs clearly from the last shot (next garment placed)
            if (!armed.current && lastShotLuma.current && lastShotLuma.current.length === luma.length) {
              let d = 0; for (let i = 0; i < luma.length; i += 4) d += Math.abs(luma[i] - lastShotLuma.current[i]);
              if (d / (luma.length / 4) > 18) armed.current = true;
            }
            const good = vd.level === "good" && stats.motion < 4 && stats.subject > 6;
            const now = performance.now();
            if (good) { if (!goodSince.current) goodSince.current = now; } else goodSince.current = 0;
            const prog = goodSince.current ? Math.min(1, (now - goodSince.current) / 900) : 0;
            setSteady(autoRef.current && armed.current ? prog : 0);
            if (autoRef.current && armed.current && prog >= 1) { shoot(); lastShotLuma.current = luma; armed.current = false; goodSince.current = 0; }
          }
          timer = window.setTimeout(tick, 200);
        };
        tick();
      } catch {
        setErr("The live camera isn't available here. Use “Take photo” instead, which opens your phone's camera.");
      }
    })();
    return () => { clearTimeout(timer); stream?.getTracks().forEach((t) => t.stop()); track.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const shoot = async () => {
    const v = video.current;
    if (!v || !v.videoWidth) return;
    const c = document.createElement("canvas");
    c.width = v.videoWidth; c.height = v.videoHeight;
    c.getContext("2d")!.drawImage(v, 0, 0);
    onShot(c.toDataURL("image/jpeg", 0.92));
    setCount((n) => n + 1);
    setFlash(true); setTimeout(() => setFlash(false), 140);
    try { navigator.vibrate?.(30); } catch { /* not supported (iOS) */ }
  };

  const toggleTorch = async () => {
    const t = track.current;
    if (!t || torch === null) return;
    try { await t.applyConstraints({ advanced: [{ torch: !torch } as MediaTrackConstraintSet] }); setTorch(!torch); } catch { setTorch(null); }
  };

  if (!open) return null;
  const ring = verdict?.level === "good" ? "border-[#3ddc84]" : verdict?.level === "warn" ? "border-[#ffd166]" : verdict ? "border-[#ff6b6b]" : "border-white/60";
  return createPortal(
    <div className="fixed inset-0 z-[60] bg-black text-white flex flex-col">
      <div className="flex items-center justify-between gap-2 px-4 pt-[max(12px,env(safe-area-inset-top))] pb-2">
        <span className="text-sm">{count ? `${count} captured` : "One item at a time, laid flat"}</span>
        <div className="flex items-center gap-2">
          {torch !== null && (
            <button type="button" onClick={toggleTorch} aria-pressed={torch} className={cx("h-10 px-3 rounded-full text-sm font-medium", torch ? "bg-accent text-black" : "bg-white/15")}>
              <Icon name="bolt" className="w-4 h-4 inline -mt-0.5" /> Torch
            </button>
          )}
          <button type="button" onClick={() => setAuto(!auto)} aria-pressed={auto} className={cx("h-10 px-3 rounded-full text-sm font-medium", auto ? "bg-accent text-black" : "bg-white/15")}>
            Auto {auto ? "on" : "off"}
          </button>
          <button type="button" onClick={onClose} className="h-10 px-4 rounded-full bg-white/15 text-sm font-medium">Done</button>
        </div>
      </div>
      <div className="relative flex-1 min-h-0">
        {err ? (
          <div className="h-full flex flex-col items-center justify-center text-center p-8 gap-4">
            <p className="max-w-xs">{err}</p>
            <button type="button" className="h-11 px-5 rounded-full bg-accent text-black font-medium" onClick={() => { onClose(); onFallback(); }}>Take photo</button>
          </div>
        ) : (
          <>
            <video ref={video} playsInline muted className="absolute inset-0 w-full h-full object-cover" />
            <div className={cx("absolute inset-[12%] border-2 rounded-[28px] pointer-events-none transition-colors", ring)}>
              {/* rule-of-thirds hint + centre mark */}
              <div className="absolute left-1/2 top-1/2 w-6 h-6 -ml-3 -mt-3 border border-white/50 rounded-full" />
            </div>
            {verdict && (
              <div className="absolute left-0 right-0 bottom-4 flex justify-center pointer-events-none">
                <span className="px-3 py-1.5 rounded-full bg-black/60 text-[13px] backdrop-blur">{verdict.hint}</span>
              </div>
            )}
            {flash && <div className="absolute inset-0 bg-white/70" />}
          </>
        )}
      </div>
      {!err && (
        <div className="flex items-center justify-center py-6 pb-[max(24px,env(safe-area-inset-bottom))]">
          <button type="button" onClick={shoot} aria-label="Capture" className="relative w-20 h-20 rounded-full border-4 border-white flex items-center justify-center active:scale-90 transition">
            <span className="w-16 h-16 rounded-full bg-white" />
            {steady > 0 && (
              <svg className="absolute -inset-1.5 w-[92px] h-[92px] -rotate-90" viewBox="0 0 92 92" aria-hidden>
                <circle cx="46" cy="46" r="43" fill="none" stroke="#3ddc84" strokeWidth="4" strokeDasharray={`${270 * steady} 999`} strokeLinecap="round" />
              </svg>
            )}
          </button>
        </div>
      )}
    </div>,
    document.body,
  );
}

/**
 * Tap-to-select cutout: tap the garment to add it, switch to "Remove" and tap what should go
 * (a hanger, a hand, the bed). Runs the on-device interactive segmenter.
 */
function CutoutRefiner({ entry, onClose, onApply }: { entry: Entry; onClose: () => void; onApply: (taps: TapPoint[]) => void }) {
  const [taps, setTaps] = useState<TapPoint[]>(entry.taps ?? []);
  const [neg, setNeg] = useState(false);
  const onTap = (ev: React.MouseEvent<HTMLDivElement>) => {
    const r = ev.currentTarget.getBoundingClientRect();
    const x = (ev.clientX - r.left) / r.width, y = (ev.clientY - r.top) / r.height;
    setTaps((t) => [...t, { x, y, negative: neg || undefined }]);
  };
  return createPortal(
    <div className="fixed inset-0 z-[70] bg-black text-white flex flex-col" role="dialog" aria-label="Fix cutout">
      <div className="flex items-center justify-between gap-2 px-4 pt-[max(12px,env(safe-area-inset-top))] pb-2">
        <span className="text-sm">Tap the garment{taps.length ? ` · ${taps.length} point${taps.length > 1 ? "s" : ""}` : ""}</span>
        <button type="button" onClick={onClose} className="h-10 px-4 rounded-full bg-white/15 text-sm font-medium">Cancel</button>
      </div>
      <div className="flex-1 min-h-0 flex items-center justify-center p-4">
        <div className="relative inline-block max-h-full cursor-crosshair select-none" onClick={onTap}>
          <img src={entry.src} alt="Original photo" className="block max-h-[70vh] max-w-full rounded-2xl" draggable={false} />
          {taps.map((t, i) => (
            <span key={i} className={cx("absolute w-6 h-6 -ml-3 -mt-3 rounded-full border-2 border-white shadow flex items-center justify-center text-[14px] font-bold", t.negative ? "bg-[#ff6b6b]" : "bg-[#3ddc84] text-black")}
              style={{ left: `${t.x * 100}%`, top: `${t.y * 100}%` }}>{t.negative ? "−" : "+"}</span>
          ))}
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-center gap-2 px-4 py-4 pb-[max(16px,env(safe-area-inset-bottom))]">
        <div className="inline-flex rounded-full bg-white/10 p-1">
          <button type="button" onClick={() => setNeg(false)} className={cx("h-9 px-4 rounded-full text-sm", !neg && "bg-white text-black")}>Keep</button>
          <button type="button" onClick={() => setNeg(true)} className={cx("h-9 px-4 rounded-full text-sm", neg && "bg-white text-black")}>Remove</button>
        </div>
        <button type="button" onClick={() => setTaps((t) => t.slice(0, -1))} disabled={!taps.length} className="h-11 px-4 rounded-full bg-white/15 text-sm disabled:opacity-40">Undo</button>
        <button type="button" onClick={() => onApply(taps)} disabled={!taps.some((t) => !t.negative)} className="h-11 px-5 rounded-full bg-accent text-black font-medium disabled:opacity-40">Cut out</button>
      </div>
    </div>,
    document.body,
  );
}

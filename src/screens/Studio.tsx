import { useEffect, useMemo, useRef, useState } from "react";
import { useStore } from "../store";
import { OCCASIONS, SLOTS, SLOT_LABEL, type GarmentItem, type Occasion, type Season, type Slot } from "../types";
import { currentSeason, generateOutfit, scoreOutfit, slotOf, type OutfitPick, type ScoreResult } from "../lib/outfitEngine";
import { OutfitCollage } from "./Looks";
import { Button, Chip, Field, Icon, ItemVisual, Segmented, Sheet, Swatch, Toggle, cx, inputCls } from "../components/ui";

export interface StudioSeed { nonce: number; items: Partial<Record<Slot, string>>; lock: Slot[]; occasion?: Occasion }

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1).replace(/-/g, " ");
const DEFAULT_ENABLED: Record<Slot, boolean> = { outerwear: true, top: true, bottom: true, footwear: true, accessory: true };

export function Studio({ seed }: { seed?: StudioSeed }) {
  const { items, byId, saveOutfit, logWear, toast } = useStore();
  const [pick, setPick] = useState<Partial<Record<Slot, string>>>({});
  const [locks, setLocks] = useState<Slot[]>([]);
  const [enabled, setEnabled] = useState(DEFAULT_ENABLED);
  const [mode, setMode] = useState<"smart" | "random">("smart");
  const [occasion, setOccasion] = useState<Occasion>("casual");
  const [seasonAware, setSeasonAware] = useState(true);
  const [spin, setSpin] = useState<Partial<Record<Slot, GarmentItem>>>({});
  const [saveOpen, setSaveOpen] = useState(false);
  const [savedId, setSavedId] = useState<string | null>(null);
  const timers = useRef<number[]>([]);
  const season: Season | undefined = seasonAware ? currentSeason() : undefined;

  const outfit: OutfitPick = useMemo(() => {
    const o: OutfitPick = {};
    for (const s of SLOTS) { const id = pick[s]; const it = id ? byId.get(id) : undefined; if (it) o[s] = it; }
    return o;
  }, [pick, byId]);
  const result: ScoreResult = useMemo(() => scoreOutfit(outfit, occasion, season), [outfit, occasion, season]);
  const available = useMemo(() => items.filter((i) => i.availability === "available"), [items]);

  const shuffle = (m = mode) => {
    if (!available.length) return;
    const locked: Partial<Record<Slot, GarmentItem | null>> = {};
    for (const s of locks) locked[s] = outfit[s] ?? null;
    const { outfit: next } = generateOutfit({ items, locked, enabled, occasion, season, mode: m, avoid: outfit });
    animateTo(next);
    setSavedId(null);
  };

  const animateTo = (next: OutfitPick) => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const ids: Partial<Record<Slot, string>> = {};
    SLOTS.forEach((s) => { if (next[s]) ids[s] = next[s]!.id; });
    if (reduce) { setPick(ids); return; }
    const moving = SLOTS.filter((s) => !locks.includes(s) && (next[s]?.id !== pick[s]));
    moving.forEach((s, k) => {
      const pool = available.filter((i) => slotOf(i) === s);
      if (!pool.length) return;
      const tick = () => setSpin((sp) => ({ ...sp, [s]: pool[Math.floor(Math.random() * pool.length)] }));
      const iv = window.setInterval(tick, 70);
      timers.current.push(iv);
      const stop = window.setTimeout(() => {
        clearInterval(iv);
        setSpin((sp) => { const n = { ...sp }; delete n[s]; return n; });
        setPick((p) => { const n = { ...p }; if (ids[s]) n[s] = ids[s]; else delete n[s]; return n; });
      }, 380 + k * 150);
      timers.current.push(stop);
    });
    // slots that don't spin (emptied) update straight away
    setPick((p) => {
      const n = { ...p };
      SLOTS.forEach((s) => { if (!locks.includes(s) && !moving.includes(s)) { if (ids[s]) n[s] = ids[s]; else delete n[s]; } });
      SLOTS.forEach((s) => { if (moving.includes(s) && !ids[s]) delete n[s]; });
      return n;
    });
  };

  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  // first visit: generate a look
  const did = useRef(false);
  useEffect(() => {
    if (did.current || !items.length || seed) return;
    did.current = true;
    const { outfit: o } = generateOutfit({ items, locked: {}, enabled, occasion, season, mode: "smart" });
    const ids: Partial<Record<Slot, string>> = {};
    SLOTS.forEach((s) => { if (o[s]) ids[s] = o[s]!.id; });
    setPick(ids);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items.length]);

  // seeded from closet ("Style it") or lookbook ("Open in studio")
  useEffect(() => {
    if (!seed) return;
    did.current = true;
    if (seed.occasion) setOccasion(seed.occasion);
    setLocks(seed.lock);
    const keys = Object.keys(seed.items) as Slot[];
    if (keys.length >= 3) { setPick(seed.items); setSavedId(null); return; }
    const locked: Partial<Record<Slot, GarmentItem | null>> = {};
    keys.forEach((s) => { const it = byId.get(seed.items[s]!); if (it) locked[s] = it; });
    const { outfit: o } = generateOutfit({ items, locked, enabled: DEFAULT_ENABLED, occasion: seed.occasion ?? occasion, season, mode: "smart" });
    const ids: Partial<Record<Slot, string>> = {};
    SLOTS.forEach((s) => { if (o[s]) ids[s] = o[s]!.id; });
    setPick(ids);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seed?.nonce]);

  const toggleLock = (s: Slot) => setLocks((l) => (l.includes(s) ? l.filter((x) => x !== s) : [...l, s]));
  const cycle = (s: Slot, dir: 1 | -1) => {
    let pool = available.filter((i) => slotOf(i) === s);
    if (s === "top" && outfit.bottom?.category === "onepiece") pool = pool.filter(() => true);
    if (!pool.length) return;
    const idx = pool.findIndex((i) => i.id === pick[s]);
    const next = pool[(idx + dir + pool.length) % pool.length];
    setPick((p) => {
      const n = { ...p, [s]: next.id };
      if (s === "bottom" && next.category === "onepiece" && !locks.includes("top")) delete n.top;
      return n;
    });
    setSavedId(null);
  };
  const clearSlot = (s: Slot) => { setPick((p) => { const n = { ...p }; delete n[s]; return n; }); setSavedId(null); };

  const ids = Object.values(pick).filter(Boolean) as string[];
  const wear = () => {
    if (!ids.length) return;
    logWear(ids, savedId ?? undefined);
    toast("Logged today's outfit. Wear counts updated.");
  };

  const ringColor = result.score >= 80 ? "var(--color-accent)" : result.score >= 60 ? "var(--color-ink)" : "var(--color-warn)";

  return (
    <div className="px-4 md:px-8 pt-4 md:pt-8 pb-32 md:pb-10">
      <header className="mb-4">
        <p className="text-sm text-muted">{available.length} pieces ready to wear{season ? ` · ${cap(season)} edit` : ""}</p>
        <h1 className="font-display text-[40px] md:text-[52px] leading-[1.02] tracking-tight">Outfit Studio</h1>
      </header>

      <div className="flex gap-2 overflow-x-auto no-scrollbar -mx-4 px-4 md:mx-0 md:px-0 pb-1">
        {OCCASIONS.map((o) => <Chip key={o.id} active={occasion === o.id} onClick={() => setOccasion(o.id)}>{o.label}</Chip>)}
      </div>
      <div className="flex flex-wrap items-center gap-3 mt-3">
        <Segmented value={mode} onChange={setMode} options={[{ id: "smart", label: <><Icon name="sparkle" className="w-4 h-4" /> Smart optimize</> }, { id: "random", label: <><Icon name="shuffle" className="w-4 h-4" /> Random</> }]} />
        <div className="w-auto"><Toggle on={seasonAware} onChange={setSeasonAware} label={<span className="text-[13px] mr-2 text-muted">Season-aware</span>} /></div>
      </div>

      <div className="grid lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] gap-6 mt-5">
        {/* slots */}
        <div className="space-y-2.5">
          {SLOTS.map((s) => {
            const shown = spin[s] ?? outfit[s];
            const covered = s === "top" && !outfit.top && outfit.bottom?.category === "onepiece";
            const locked = locks.includes(s);
            const optional = s === "outerwear" || s === "accessory";
            return (
              <div key={s} className={cx("rounded-[22px] border flex items-stretch gap-3 p-2.5 pr-2 transition-colors", locked ? "border-ink bg-surface" : "border-line", !enabled[s] && "opacity-50")}>
                <div className="card-tile w-[92px] h-[104px] sm:w-[120px] sm:h-[132px] rounded-[18px] shrink-0 p-2.5 overflow-hidden relative">
                  {shown ? (
                    <div key={spin[s] ? "spin" : shown.id} className={cx("w-full h-full", spin[s] ? "blur-[1.5px] animate-reel" : "animate-land")}><ItemVisual item={shown} /></div>
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-muted text-[12px] text-center">{covered ? "Covered by one-piece" : "Empty"}</div>
                  )}
                </div>
                <div className="min-w-0 flex-1 py-1 flex flex-col">
                  <div className="text-[12px] text-muted flex items-center gap-1.5">{SLOT_LABEL[s]}{locked && <Icon name="lock" className="w-3 h-3" />}</div>
                  {shown && !spin[s] ? (
                    <>
                      <div className="font-medium leading-snug line-clamp-2 text-[15px]">{shown.name}</div>
                      <div className="flex items-center gap-1.5 mt-1 text-[12px] text-muted">
                        <Swatch hex={shown.color.dominant.hex} size="w-3 h-3" />
                        <span className="truncate">{cap(shown.shape.fit)} · {cap(shown.pattern)}</span>
                      </div>
                    </>
                  ) : spin[s] ? <div className="font-medium text-muted">…</div> : null}
                  <div className="mt-auto flex items-center gap-0.5 -ml-2">
                    <SmallBtn icon="left" label={`Previous ${SLOT_LABEL[s]}`} onClick={() => cycle(s, -1)} />
                    <SmallBtn icon="right" label={`Next ${SLOT_LABEL[s]}`} onClick={() => cycle(s, 1)} />
                    {optional && shown && !locked && <SmallBtn icon="close" label={`Remove ${SLOT_LABEL[s]}`} onClick={() => clearSlot(s)} />}
                  </div>
                </div>
                <div className="flex flex-col items-center justify-between py-0.5">
                  <button type="button" onClick={() => toggleLock(s)} aria-pressed={locked} aria-label={locked ? `Unlock ${SLOT_LABEL[s]}` : `Lock ${SLOT_LABEL[s]}`}
                    className={cx("w-11 h-11 rounded-full flex items-center justify-center transition", locked ? "bg-ink text-bg" : "bg-surface text-ink")}>
                    <Icon name={locked ? "lock" : "unlock"} />
                  </button>
                  {optional && (
                    <button type="button" onClick={() => setEnabled((e) => ({ ...e, [s]: !e[s] }))} className="text-[11px] text-muted underline underline-offset-2 h-8 px-1" aria-pressed={enabled[s]}>
                      {enabled[s] ? "Skip slot" : "Use slot"}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* score + reasons */}
        <aside className="space-y-4 lg:sticky lg:top-6 self-start">
          <OutfitCollage items={spin.top || spin.bottom ? { ...outfit, ...spin } : outfit} className="hidden lg:block aspect-[5/4] rounded-[26px]" />
          <div className="rounded-[26px] bg-ink text-bg p-5 relative overflow-hidden">
            <div className="flex items-center gap-4">
              <div className="relative w-20 h-20 shrink-0">
                <svg viewBox="0 0 36 36" className="w-20 h-20 -rotate-90">
                  <circle cx="18" cy="18" r="15.5" fill="none" stroke="currentColor" strokeOpacity=".15" strokeWidth="3" />
                  <circle cx="18" cy="18" r="15.5" fill="none" stroke={ringColor} strokeWidth="3" strokeLinecap="round" strokeDasharray={`${(result.score / 100) * 97.4} 97.4`} className="transition-all duration-700" />
                </svg>
                <span className="absolute inset-0 flex items-center justify-center font-display text-3xl">{result.score}</span>
              </div>
              <div>
                <div className="font-display text-2xl leading-tight">{result.score >= 85 ? "Editor's pick" : result.score >= 70 ? "Strong look" : result.score >= 55 ? "Works with intent" : "Bold experiment"}</div>
                <div className="text-[13px] opacity-70">Style score for {OCCASIONS.find((o) => o.id === occasion)?.label.toLowerCase()}</div>
              </div>
            </div>
            <div className="mt-4">
              <div className="text-[12px] opacity-60 mb-2 flex items-center gap-1.5"><Icon name="sparkle" className="w-3.5 h-3.5" /> Why this works</div>
              <ul className="space-y-1.5">
                {result.reasons.length ? result.reasons.map((r) => (
                  <li key={r} className="flex gap-2 text-[15px] leading-snug"><span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-accent shrink-0" />{r}</li>
                )) : <li className="text-[15px] opacity-70">Add a top, bottom and shoes to get styling notes.</li>}
                {result.warnings.map((w) => (
                  <li key={w} className="flex gap-2 text-[15px] leading-snug opacity-80"><span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-warn shrink-0" />{w}</li>
                ))}
              </ul>
            </div>
            <div className="grid grid-cols-5 gap-1.5 mt-5">
              {(["color", "pattern", "silhouette", "formality", "context"] as const).map((k) => (
                <div key={k}>
                  <div className="h-1.5 rounded-full bg-bg/15 overflow-hidden"><div className="h-full bg-accent transition-all duration-700" style={{ width: `${Math.round((result.parts[k] ?? 0) * 100)}%` }} /></div>
                  <div className="text-[11px] opacity-60 mt-1">{k === "context" ? "Occasion" : cap(k)}</div>
                </div>
              ))}
            </div>
          </div>

          <div className="hidden md:flex gap-2 flex-wrap">
            <Button variant="accent" onClick={() => shuffle()} className="flex-1 h-14 text-base"><Icon name={mode === "smart" ? "sparkle" : "shuffle"} /> {mode === "smart" ? "Optimize" : "Shuffle"} {locks.length ? "unlocked" : "all"}</Button>
            <Button variant="outline" onClick={() => setSaveOpen(true)} disabled={!ids.length} className="h-14">{savedId ? "Saved ✓" : "Save look"}</Button>
            <Button variant="outline" onClick={wear} disabled={!ids.length} className="h-14">Wear today</Button>
          </div>
          <p className="text-[13px] text-muted">Lock the pieces you love, then shuffle the rest. Smart mode tests hundreds of combinations from available items against color harmony, pattern balance, proportion, formality and weather rules.</p>
        </aside>
      </div>

      {/* mobile action bar */}
      <div className="md:hidden fixed left-0 right-0 bottom-[calc(64px+env(safe-area-inset-bottom))] z-30 px-4 pb-2 pt-6 bg-gradient-to-t from-bg via-bg/90 to-transparent">
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => setSaveOpen(true)} disabled={!ids.length} className="h-14 px-4 bg-bg" title="Save look"><Icon name="heart" fill={!!savedId} /></Button>
          <Button variant="accent" onClick={() => shuffle()} className="flex-1 h-14 text-base shadow-lg"><Icon name={mode === "smart" ? "sparkle" : "shuffle"} /> {mode === "smart" ? "Optimize" : "Shuffle"} {locks.length ? `${5 - locks.length} slots` : "all"}</Button>
          <Button variant="outline" onClick={wear} disabled={!ids.length} className="h-14 px-4 bg-bg" title="Wear today"><Icon name="check" /></Button>
        </div>
      </div>

      <SaveLook
        open={saveOpen}
        onClose={() => setSaveOpen(false)}
        occasion={occasion}
        onSave={(name, tags, notes) => {
          const id = crypto.randomUUID();
          saveOutfit({ id, name, items: { ...pick }, occasion, tags, notes, score: result.score, reasons: result.reasons, favorite: false, createdAt: new Date().toISOString(), wornOn: [] });
          setSavedId(id);
          setSaveOpen(false);
          toast(`Saved “${name}” to your lookbook`);
        }}
      />
    </div>
  );
}

function SmallBtn({ icon, label, onClick }: { icon: string; label: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} aria-label={label} title={label} className="w-10 h-10 rounded-full flex items-center justify-center hover:bg-surface active:scale-90 transition">
      <Icon name={icon} className="w-5 h-5" />
    </button>
  );
}

function SaveLook({ open, onClose, onSave, occasion }: { open: boolean; onClose: () => void; onSave: (n: string, t: string[], notes: string) => void; occasion: Occasion }) {
  const [name, setName] = useState("");
  const [tags, setTags] = useState("");
  const [notes, setNotes] = useState("");
  useEffect(() => {
    if (open) {
      const day = new Date().toLocaleDateString(undefined, { weekday: "long" });
      setName(`${day} ${OCCASIONS.find((o) => o.id === occasion)?.label.split(" ")[0].toLowerCase()} look`.replace(/^\w/, (c) => c.toUpperCase()));
      setTags(""); setNotes("");
    }
  }, [open, occasion]);
  return (
    <Sheet open={open} onClose={onClose} title="Save look" footer={<>
      <Button variant="ghost" onClick={onClose}>Cancel</Button>
      <Button onClick={() => onSave(name.trim() || "Untitled look", tags.split(",").map((t) => t.trim().toLowerCase()).filter(Boolean), notes.trim())}><Icon name="check" /> Save to lookbook</Button>
    </>}>
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); }}>
        <Field label="Name"><input className={inputCls} value={name} onChange={(e) => setName(e.target.value)} autoFocus /></Field>
        <Field label="Tags" hint="Comma separated, e.g. date night, spring"><input className={inputCls} value={tags} onChange={(e) => setTags(e.target.value)} /></Field>
        <Field label="Notes"><textarea className={cx(inputCls, "h-24 py-2")} value={notes} onChange={(e) => setNotes(e.target.value)} /></Field>
      </form>
    </Sheet>
  );
}

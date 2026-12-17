import { useEffect, useMemo, useState } from "react";
import { useStore } from "../store";
import { OCCASIONS, SLOTS, type GarmentItem, type OutfitCombination, type Slot } from "../types";
import { scoreOutfit } from "../lib/outfitEngine";
import { localDate } from "../data/sampleWardrobe";
import { Badge, Button, Empty, Field, Icon, IconButton, ItemVisual, Segmented, Sheet, cx, fmtDate, inputCls, selectCls } from "../components/ui";

export function openInStudio(o: OutfitCombination) {
  window.dispatchEvent(new CustomEvent("fynn:studio", { detail: o }));
}

export function OutfitCollage({ items, className }: { items: Partial<Record<Slot, GarmentItem>>; className?: string }) {
  const pos: Record<Slot, string> = {
    outerwear: "left-[2%] top-[4%] w-[52%] h-[54%] z-[1]",
    top: "left-[36%] top-[3%] w-[52%] h-[46%] z-[2]",
    bottom: "left-[26%] top-[38%] w-[48%] h-[56%] z-[3]",
    footwear: "left-[2%] bottom-[2%] w-[34%] h-[26%] z-[4]",
    accessory: "right-[2%] bottom-[6%] w-[30%] h-[30%] z-[4]",
  };
  const onePiece = items.bottom?.category === "onepiece";
  return (
    <div className={cx("relative card-tile overflow-hidden", className)}>
      {SLOTS.map((s) => {
        const it = items[s];
        if (!it) return null;
        const p = onePiece && s === "bottom" ? "left-[30%] top-[6%] w-[48%] h-[86%] z-[3]" : pos[s];
        return <div key={s} className={cx("absolute p-[2%]", p)}><ItemVisual item={it} /></div>;
      })}
    </div>
  );
}

export function Looks() {
  const { outfits, byId, wearLog } = useStore();
  const [tab, setTab] = useState<"book" | "calendar">("book");
  const [openId, setOpenId] = useState<string | null>(null);
  const [filter, setFilter] = useState<"all" | "fav">("all");

  const list = outfits.filter((o) => filter === "all" || o.favorite);
  const resolve = (o: OutfitCombination) => {
    const r: Partial<Record<Slot, GarmentItem>> = {};
    for (const s of SLOTS) { const id = o.items[s]; const it = id ? byId.get(id) : undefined; if (it) r[s] = it; }
    return r;
  };

  return (
    <div className="px-4 md:px-8 pt-4 md:pt-8 pb-10">
      <header className="flex flex-wrap items-end justify-between gap-3 mb-5">
        <div>
          <p className="text-sm text-muted">{outfits.length} saved looks · {wearLog.length} days logged</p>
          <h1 className="font-display text-[40px] md:text-[52px] leading-[1.02] tracking-tight">Lookbook</h1>
        </div>
        <Segmented value={tab} onChange={setTab} options={[{ id: "book", label: "Looks" }, { id: "calendar", label: <><Icon name="calendar" className="w-4 h-4" /> Calendar</> }]} />
      </header>

      {tab === "book" ? (
        <>
          <div className="flex gap-2 mb-4">
            {(["all", "fav"] as const).map((f) => (
              <button key={f} type="button" onClick={() => setFilter(f)} className={cx("h-8 px-3 rounded-full text-[13px] font-medium", filter === f ? "bg-accent text-black" : "text-muted hover:text-ink")}>{f === "all" ? "All looks" : "♥ Favorites"}</button>
            ))}
          </div>
          {list.length === 0 ? (
            <Empty title="No saved looks yet" icon="looks">Build an outfit in the Studio and tap Save look.</Empty>
          ) : (
            <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-4">
              {list.map((o, k) => (
                <button key={o.id} type="button" onClick={() => setOpenId(o.id)} className="text-left group animate-rise" style={{ animationDelay: `${Math.min(k, 10) * 30}ms` }}>
                  <OutfitCollage items={resolve(o)} className="aspect-[4/5] rounded-[24px] transition-transform duration-300 group-hover:-translate-y-0.5" />
                  <div className="pt-2 px-1">
                    <div className="flex items-center gap-1.5">
                      <h3 className="font-medium truncate">{o.name}</h3>
                      {o.favorite && <Icon name="heart" fill className="w-3.5 h-3.5 text-[#e5484d] shrink-0" />}
                    </div>
                    <p className="text-[12px] text-muted">
                      {o.occasion ? OCCASIONS.find((x) => x.id === o.occasion)?.label + " · " : ""}
                      {o.wornOn.length ? `Worn ${o.wornOn.length}× · ${fmtDate([...o.wornOn].sort().at(-1))}` : "Not worn yet"}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          )}
        </>
      ) : (
        <Calendar onOpenLook={setOpenId} />
      )}

      <LookDetail id={openId} onClose={() => setOpenId(null)} resolve={resolve} />
    </div>
  );
}

function LookDetail({ id, onClose, resolve }: { id: string | null; onClose: () => void; resolve: (o: OutfitCombination) => Partial<Record<Slot, GarmentItem>> }) {
  const { outfits, updateOutfit, deleteOutfit, logWear, toast } = useStore();
  const o = outfits.find((x) => x.id === id);
  const [date, setDate] = useState(localDate());
  const [tags, setTags] = useState("");
  useEffect(() => { if (o) setTags(o.tags.join(", ")); setDate(localDate()); }, [id]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!o) return null;
  const items = resolve(o);
  const live = scoreOutfit(items, o.occasion);
  const missing = Object.values(o.items).length - Object.values(items).length;
  const unavailable = Object.values(items).filter((i) => i.availability !== "available");

  return (
    <Sheet open={!!o} onClose={onClose} wide title={
      <input value={o.name} onChange={(e) => updateOutfit(o.id, { name: e.target.value })} aria-label="Look name" className="font-display text-2xl bg-transparent outline-none border-b border-transparent focus:border-line w-full" />
    } footer={<>
      <Button variant="danger" onClick={() => { deleteOutfit(o.id); onClose(); }} className="mr-auto"><Icon name="trash" /> Delete</Button>
      <Button variant="outline" onClick={() => { openInStudio(o); onClose(); }}><Icon name="studio" /> Open in Studio</Button>
      <Button variant="accent" onClick={() => { logWear(Object.values(items).map((i) => i.id), o.id); toast(`Wearing “${o.name}” today`); }}><Icon name="check" /> Wear today</Button>
    </>}>
      <div className="grid md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-6">
        <div>
          <OutfitCollage items={items} className="aspect-[4/5] rounded-[26px]" />
          <div className="flex gap-2 mt-3 overflow-x-auto no-scrollbar">
            {Object.values(items).map((it) => (
              <div key={it.id} className="w-16 shrink-0">
                <div className="card-tile w-16 h-16 rounded-xl p-1.5"><ItemVisual item={it} /></div>
                <div className="text-[11px] text-muted mt-1 line-clamp-2 leading-tight">{it.name}</div>
              </div>
            ))}
          </div>
        </div>
        <div className="space-y-5">
          <div className="flex flex-wrap gap-1.5 items-center">
            <Badge tone="accent">Score {live.score}</Badge>
            {o.occasion && <Badge>{OCCASIONS.find((x) => x.id === o.occasion)?.label}</Badge>}
            <IconButton name="heart" label="Favorite" fill={o.favorite} onClick={() => updateOutfit(o.id, { favorite: !o.favorite })} className={cx("ml-auto", o.favorite && "text-[#e5484d]")} />
          </div>
          {(missing > 0 || unavailable.length > 0) && (
            <p className="text-[13px] text-warn">{missing > 0 ? `${missing} piece(s) were deleted from the closet. ` : ""}{unavailable.length ? `${unavailable.map((u) => u.name).join(", ")} ${unavailable.length > 1 ? "are" : "is"} in the laundry.` : ""}</p>
          )}
          <div>
            <div className="text-[13px] text-muted mb-1.5">Why this works</div>
            <ul className="space-y-1">{(live.reasons.length ? live.reasons : o.reasons ?? []).map((r) => <li key={r} className="flex gap-2"><span className="mt-2 w-1.5 h-1.5 rounded-full bg-accent shrink-0" />{r}</li>)}</ul>
          </div>
          <Field label="Tags"><input className={inputCls} value={tags} onChange={(e) => setTags(e.target.value)} onBlur={() => updateOutfit(o.id, { tags: tags.split(",").map((t) => t.trim().toLowerCase()).filter(Boolean) })} placeholder="date night, spring" /></Field>
          <Field label="Notes"><textarea className={cx(inputCls, "h-20 py-2")} value={o.notes ?? ""} onChange={(e) => updateOutfit(o.id, { notes: e.target.value })} /></Field>
          <div className="rounded-2xl bg-surface p-4">
            <div className="text-[13px] text-muted mb-2">Wear log</div>
            <div className="flex flex-wrap gap-1.5 mb-3">
              {o.wornOn.length ? [...o.wornOn].sort().reverse().map((d, i) => <Badge key={d + i}>{fmtDate(d)}</Badge>) : <span className="text-[15px]">Not worn yet</span>}
            </div>
            <div className="flex gap-2">
              <input type="date" value={date} max={localDate()} onChange={(e) => setDate(e.target.value)} className={cx(inputCls, "flex-1")} aria-label="Date worn" />
              <Button variant="outline" onClick={() => { logWear(Object.values(items).map((i) => i.id), o.id, date); toast(`Logged for ${fmtDate(date)}`); }}>Log</Button>
            </div>
          </div>
        </div>
      </div>
    </Sheet>
  );
}

function Calendar({ onOpenLook }: { onOpenLook: (id: string) => void }) {
  const { wearLog, byId, outfits, logWear, unlogWear } = useStore();
  const [month, setMonth] = useState(() => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), 1); });
  const [day, setDay] = useState<string | null>(null);
  const [pickLook, setPickLook] = useState("");

  const byDate = useMemo(() => {
    const m = new Map<string, typeof wearLog>();
    wearLog.forEach((w) => m.set(w.date, [...(m.get(w.date) ?? []), w]));
    return m;
  }, [wearLog]);

  const first = (month.getDay() + 6) % 7; // Monday-first
  const daysIn = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const cells = Array.from({ length: Math.ceil((first + daysIn) / 7) * 7 }, (_, i) => {
    const d = i - first + 1;
    return d >= 1 && d <= daysIn ? localDate(new Date(month.getFullYear(), month.getMonth(), d)) : null;
  });
  const today = localDate();
  const entries = day ? byDate.get(day) ?? [] : [];

  return (
    <div>
      <div className="flex items-center justify-between mb-3">
        <IconButton name="left" label="Previous month" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))} />
        <h2 className="font-display text-2xl">{month.toLocaleDateString(undefined, { month: "long", year: "numeric" })}</h2>
        <IconButton name="right" label="Next month" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))} />
      </div>
      <div className="grid grid-cols-7 gap-1 text-center text-[12px] text-muted mb-1">
        {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => <div key={d}>{d}</div>)}
      </div>
      <div className="grid grid-cols-7 gap-1">
        {cells.map((d, i) => {
          if (!d) return <div key={i} />;
          const es = byDate.get(d) ?? [];
          const thumbs = es.flatMap((e) => e.itemIds).map((id) => byId.get(id)).filter(Boolean).slice(0, 2) as GarmentItem[];
          return (
            <button key={d} type="button" onClick={() => { setDay(d); setPickLook(""); }}
              className={cx("aspect-[3/4] md:aspect-square rounded-xl p-1 flex flex-col text-left transition", es.length ? "bg-surface" : "hover:bg-surface/60", d === today && "ring-2 ring-accent")}>
              <span className={cx("text-[12px] font-medium px-0.5", d > today && "text-muted")}>{Number(d.slice(8))}</span>
              <span className="flex-1 grid grid-cols-2 gap-0.5 items-center">
                {thumbs.map((t) => <span key={t.id} className="block aspect-square"><ItemVisual item={t} /></span>)}
              </span>
            </button>
          );
        })}
      </div>

      <Sheet open={!!day} onClose={() => setDay(null)} title={day ? new Date(day + "T12:00").toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" }) : ""}>
        {entries.length === 0 && <p className="text-muted mb-4">Nothing logged for this day.</p>}
        <ul className="space-y-3 mb-5">
          {entries.map((e, k) => {
            const look = outfits.find((o) => o.id === e.outfitId);
            return (
              <li key={k} className="rounded-2xl border border-line p-3">
                <div className="flex items-center justify-between gap-2 mb-2">
                  {look ? <button type="button" className="font-medium underline underline-offset-4" onClick={() => { setDay(null); onOpenLook(look.id); }}>{look.name}</button> : <span className="font-medium">Outfit</span>}
                  <Button variant="ghost" className="h-9 text-sm" onClick={() => unlogWear(e.date, e.outfitId, e.itemIds)}>Remove</Button>
                </div>
                <div className="flex gap-2 overflow-x-auto no-scrollbar">
                  {e.itemIds.map((id) => byId.get(id)).filter(Boolean).map((it) => (
                    <div key={it!.id} className="card-tile w-14 h-14 rounded-xl p-1 shrink-0" title={it!.name}><ItemVisual item={it!} /></div>
                  ))}
                </div>
              </li>
            );
          })}
        </ul>
        {outfits.length > 0 && day && day <= today && (
          <div className="flex gap-2">
            <select className={cx(selectCls, "flex-1")} value={pickLook} onChange={(e) => setPickLook(e.target.value)} aria-label="Saved look">
              <option value="">Log a saved look…</option>
              {outfits.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
            </select>
            <Button disabled={!pickLook} onClick={() => {
              const o = outfits.find((x) => x.id === pickLook)!;
              logWear((Object.values(o.items) as string[]).filter((id) => byId.has(id)), o.id, day);
              setPickLook("");
            }}>Log</Button>
          </div>
        )}
      </Sheet>
    </div>
  );
}

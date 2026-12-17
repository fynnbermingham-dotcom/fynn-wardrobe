import { useEffect, useState } from "react";
import { useStore } from "../store";
import { CATEGORY_LABEL, FORMALITY_LABEL, type GarmentItem } from "../types";
import { ItemEditor } from "../components/ItemEditor";
import { Badge, Button, Icon, ItemVisual, Segmented, Sheet, Swatch, cx, fmtDate } from "../components/ui";

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1).replace(/-/g, " ");

export function styleItem(id: string) {
  window.dispatchEvent(new CustomEvent("fynn:style", { detail: id }));
}

export function ItemDetail({ id, onClose }: { id: string | null; onClose: () => void }) {
  const { byId, updateItem, deleteItem, logWear, toast, outfits } = useStore();
  const item = id ? byId.get(id) : undefined;
  const [mode, setMode] = useState<"view" | "edit">("view");
  const [draft, setDraft] = useState<GarmentItem | null>(null);
  useEffect(() => { setMode("view"); setDraft(null); }, [id]);
  if (!item) return <Sheet open={false} onClose={onClose}>{null}</Sheet>;

  const startEdit = () => { setDraft(structuredClone(item)); setMode("edit"); };
  const save = () => { if (draft) updateItem(item.id, draft); setMode("view"); toast("Changes saved"); };
  const inLooks = outfits.filter((o) => Object.values(o.items).includes(item.id));

  return (
    <Sheet
      open={!!item}
      onClose={onClose}
      wide
      title={mode === "edit" ? "Edit tags" : item.name}
      footer={mode === "edit" ? (
        <>
          <Button variant="ghost" onClick={() => setMode("view")}>Cancel</Button>
          <Button onClick={save}><Icon name="check" /> Save changes</Button>
        </>
      ) : (
        <>
          <Button variant="danger" onClick={() => { deleteItem(item.id); onClose(); }} className="mr-auto"><Icon name="trash" /> Delete</Button>
          <Button variant="outline" onClick={startEdit}><Icon name="edit" /> Edit</Button>
          <Button variant="accent" onClick={() => { styleItem(item.id); onClose(); }}><Icon name="sparkle" /> Style it</Button>
        </>
      )}
    >
      {mode === "edit" && draft ? (
        <div className="grid md:grid-cols-[200px_1fr] gap-6">
          <div className="card-tile aspect-[4/5] rounded-[22px] p-6 md:sticky md:top-0"><ItemVisual item={draft} /></div>
          <ItemEditor item={draft} onChange={(p) => setDraft({ ...draft, ...p })} />
        </div>
      ) : (
        <div className="grid md:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] gap-6">
          <div className="card-tile aspect-[4/5] rounded-[26px] p-[10%] relative">
            <ItemVisual item={item} />
            <button type="button" onClick={() => updateItem(item.id, { favorite: !item.favorite })} className={cx("absolute top-3 right-3 w-11 h-11 rounded-full bg-bg/80 backdrop-blur flex items-center justify-center", item.favorite && "text-[#e5484d]")} aria-label="Toggle favorite">
              <Icon name="heart" fill={item.favorite} />
            </button>
          </div>
          <div className="space-y-5">
            <div className="flex flex-wrap gap-1.5">
              <Badge>{CATEGORY_LABEL[item.category]} · {cap(item.subcategory)}</Badge>
              <Badge>{cap(item.pattern)}</Badge>
              <Badge>{cap(item.shape.fit)} fit</Badge>
              {item.brand && <Badge>{item.brand}</Badge>}
              {item.aiSource && item.aiSource !== "sample" && <Badge tone="accent">Tagged by {item.aiSource === "heuristic" ? "on-device" : cap(item.aiSource)}</Badge>}
            </div>

            <div>
              <h4 className="text-[13px] text-muted mb-2">Color code</h4>
              <div className="flex items-center gap-3">
                <Swatch hex={item.color.dominant.hex} size="w-12 h-12" />
                <div>
                  <div className="font-medium">{item.color.dominant.name}</div>
                  <div className="text-[13px] text-muted font-mono">{item.color.dominant.hex.toUpperCase()}</div>
                </div>
                <div className="flex gap-1.5 ml-2">{item.color.accents.map((a, i) => <Swatch key={i} hex={a.hex} size="w-7 h-7" title={a.name} />)}</div>
              </div>
              <p className="text-[13px] text-muted mt-2">{cap(item.color.temperature)} · {item.color.lightness === "low" ? "dark" : item.color.lightness === "high" ? "light" : "mid"} tone · {item.color.saturation === "low" ? "muted" : item.color.saturation === "high" ? "vivid" : "moderate"} saturation</p>
            </div>

            <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-[15px]">
              {item.shape.neckline !== "none" && <Def k="Neckline" v={cap(item.shape.neckline)} />}
              {item.shape.sleeve !== "none" && <Def k="Sleeves" v={cap(item.shape.sleeve)} />}
              {item.shape.cut !== "none" && <Def k="Cut" v={cap(item.shape.cut) + (item.shape.highWaisted ? ", high-waisted" : "")} />}
              <Def k="Seasons" v={item.seasons.length ? item.seasons.map(cap).join(", ") : "All-season"} />
              <Def k="Formality" v={`${item.formality} · ${FORMALITY_LABEL[item.formality]}`} />
              <Def k="Warmth" v={`${"●".repeat(item.warmth)}${"○".repeat(5 - item.warmth)}${item.waterproof ? " · waterproof" : ""}`} />
            </dl>

            {item.tags.length > 0 && <div className="flex flex-wrap gap-1.5">{item.tags.map((t) => <span key={t} className="text-[13px] text-muted">#{t}</span>)}</div>}
            {item.notes && <p className="text-[15px] italic">{item.notes}</p>}

            <div className="rounded-2xl bg-surface p-4">
              <div className="flex items-end justify-between gap-3">
                <div>
                  <div className="font-display text-4xl leading-none">{item.wearCount}×</div>
                  <div className="text-[13px] text-muted mt-1">worn · last {fmtDate(item.lastWorn).toLowerCase()}</div>
                </div>
                <Button variant="solid" onClick={() => { logWear([item.id]); toast(`Logged ${item.name} as worn today`); }} disabled={item.availability !== "available"}>
                  <Icon name="check" /> Wore it today
                </Button>
              </div>
              <div className="mt-4">
                <div className="text-[13px] text-muted mb-1.5">Availability</div>
                <Segmented
                  value={item.availability}
                  onChange={(v) => updateItem(item.id, { availability: v })}
                  options={[{ id: "available", label: "Available" }, { id: "laundry", label: "In laundry" }, { id: "repair", label: "Repair" }, { id: "stored", label: "Stored" }]}
                  className="flex-wrap"
                />
                <p className="text-[12px] text-muted mt-1.5">Anything not available is left out of outfit suggestions.</p>
              </div>
            </div>
            {inLooks.length > 0 && <p className="text-[13px] text-muted">In {inLooks.length} saved look{inLooks.length > 1 ? "s" : ""}: {inLooks.map((o) => o.name).join(", ")}</p>}
          </div>
        </div>
      )}
    </Sheet>
  );
}

function Def({ k, v }: { k: string; v: string }) {
  return <div><dt className="text-[13px] text-muted">{k}</dt><dd>{v}</dd></div>;
}

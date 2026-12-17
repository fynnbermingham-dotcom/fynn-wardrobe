import { useMemo, useState } from "react";
import { useStore } from "../store";
import {
  CATEGORY_LABEL, COLOR_FAMILIES, FITS, FORMALITY_LABEL, PATTERNS, SEASONS,
  type Category, type ColorFamily, type FitType, type GarmentItem, type PatternType, type Season,
} from "../types";
import { Badge, Button, Chip, Empty, Icon, IconButton, ItemVisual, Segmented, Sheet, Swatch, cx, daysSince, fmtDate, inputCls } from "../components/ui";
import { ItemDetail } from "./ItemDetail";
import { hslOf } from "../lib/color";

const FAMILY_HEX: Record<ColorFamily, string> = {
  black: "#111", white: "#f7f7f5", grey: "#9a9ca0", beige: "#d6c9ad", brown: "#8a5a3a", navy: "#1c2540",
  denim: "#5675a0", blue: "#2f56c7", teal: "#1f6f74", green: "#2f7a4d", olive: "#5d6033", yellow: "#efce2a",
  orange: "#e0762a", red: "#b3122a", pink: "#e98ab0", purple: "#6c3fb0", metallic: "linear-gradient(135deg,#d9dbe0,#8d9096,#e7e8eb)",
};

type Status = "all" | "favorites" | "least" | "laundry" | "available";
type Sort = "recent" | "most" | "least" | "color" | "name";

interface Filters {
  colors: ColorFamily[]; patterns: PatternType[]; fits: FitType[]; seasons: Season[]; formality: number[];
}
const EMPTY: Filters = { colors: [], patterns: [], fits: [], seasons: [], formality: [] };
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1).replace(/-/g, " ");
const toggle = <T,>(a: T[], v: T) => (a.includes(v) ? a.filter((x) => x !== v) : [...a, v]);

export function Closet({ onAdd }: { onAdd: () => void }) {
  const { items, updateItem } = useStore();
  const [q, setQ] = useState("");
  const [cat, setCat] = useState<Category | "all">("all");
  const [grouped, setGrouped] = useState(false);
  const [status, setStatus] = useState<Status>("all");
  const [sort, setSort] = useState<Sort>("recent");
  const [f, setF] = useState<Filters>(EMPTY);
  const [filterOpen, setFilterOpen] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);

  const activeCount = f.colors.length + f.patterns.length + f.fits.length + f.seasons.length + f.formality.length;

  const list = useMemo(() => {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    let r = items.filter((i) => {
      if (cat !== "all" && i.category !== cat) return false;
      if (status === "favorites" && !i.favorite) return false;
      if (status === "laundry" && i.availability === "available") return false;
      if (status === "available" && i.availability !== "available") return false;
      if (f.colors.length && !f.colors.includes(i.color.dominant.family)) return false;
      if (f.patterns.length && !f.patterns.includes(i.pattern)) return false;
      if (f.fits.length && !f.fits.includes(i.shape.fit)) return false;
      if (f.seasons.length && i.seasons.length && !i.seasons.some((s) => f.seasons.includes(s))) return false;
      if (f.formality.length && !f.formality.includes(i.formality)) return false;
      if (words.length) {
        const hay = [i.name, i.subcategory, i.category, i.color.dominant.name, i.color.dominant.family, i.pattern, i.shape.fit, i.brand ?? "", ...i.tags, ...i.color.accents.map((a) => a.name)].join(" ").toLowerCase();
        if (!words.every((w) => hay.includes(w))) return false;
      }
      return true;
    });
    const s = status === "least" ? "least" : sort;
    r = [...r].sort((a, b) => {
      switch (s) {
        case "most": return b.wearCount - a.wearCount;
        case "least": return a.wearCount - b.wearCount || daysSince(b.lastWorn) - daysSince(a.lastWorn);
        case "color": { const [ha, sa, la] = hslOf(a.color.dominant.hex), [hb, sb, lb] = hslOf(b.color.dominant.hex);
          const ka = sa < 0.15 ? -1 + la : ha, kb = sb < 0.15 ? -1 + lb : hb; return ka - kb; }
        case "name": return a.name.localeCompare(b.name);
        default: return b.createdAt.localeCompare(a.createdAt);
      }
    });
    return r;
  }, [items, q, cat, status, sort, f]);

  const groups = useMemo(() => {
    if (!grouped || cat !== "all") return [{ key: "all", label: "", items: list }];
    return (Object.keys(CATEGORY_LABEL) as Category[]).map((c) => ({ key: c, label: CATEGORY_LABEL[c], items: list.filter((i) => i.category === c) })).filter((g) => g.items.length);
  }, [list, grouped, cat]);

  const counts = useMemo(() => {
    const m: Record<string, number> = { all: items.length };
    items.forEach((i) => { m[i.category] = (m[i.category] ?? 0) + 1; });
    return m;
  }, [items]);
  const inLaundry = items.filter((i) => i.availability !== "available").length;

  return (
    <div>
      {/* Hero */}
      <header className="px-4 md:px-8 pt-4 md:pt-8 pb-3">
        <div className="flex items-end justify-between gap-4">
          <div>
            <p className="text-sm text-muted">{items.length} pieces · {inLaundry} in laundry</p>
            <h1 className="font-display text-[40px] md:text-[52px] leading-[1.02] tracking-tight">The Closet</h1>
          </div>
          <div className="hidden md:block"><Button variant="accent" onClick={onAdd}><Icon name="plus" /> Add item</Button></div>
        </div>
        <div className="mt-4 flex gap-2">
          <div className="relative flex-1">
            <Icon name="search" className="w-5 h-5 absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
            <input
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search “navy knit”, “linen”, “work”…"
              className={cx(inputCls, "pl-11 rounded-full bg-surface border-transparent")}
              aria-label="Search wardrobe"
            />
          </div>
          <button type="button" onClick={() => setFilterOpen(true)} className={cx("relative shrink-0 h-11 px-4 rounded-full inline-flex items-center gap-2 text-sm font-medium", activeCount ? "bg-ink text-bg" : "bg-surface")}>
            <Icon name="filter" /> <span className="hidden sm:inline">Filters</span>
            {activeCount > 0 && <span className="min-w-5 h-5 px-1 rounded-full bg-accent text-black text-xs flex items-center justify-center">{activeCount}</span>}
          </button>
        </div>
      </header>

      {/* Category + status rails */}
      <div className="sticky top-[env(safe-area-inset-top)] z-20 bg-bg/90 backdrop-blur border-b border-line">
        <div className="flex gap-2 overflow-x-auto no-scrollbar px-4 md:px-8 py-2.5">
          <Chip active={cat === "all"} onClick={() => setCat("all")}>All <span className="opacity-60">{counts.all}</span></Chip>
          {(Object.keys(CATEGORY_LABEL) as Category[]).map((c) => (
            <Chip key={c} active={cat === c} onClick={() => setCat(c)}>{CATEGORY_LABEL[c]} <span className="opacity-60">{counts[c] ?? 0}</span></Chip>
          ))}
        </div>
        <div className="flex gap-2 items-center overflow-x-auto no-scrollbar px-4 md:px-8 pb-2.5">
          {([["all", "Everything"], ["favorites", "♥ Favorites"], ["least", "Least worn"], ["available", "Ready to wear"], ["laundry", "In laundry"]] as [Status, string][]).map(([s, l]) => (
            <button key={s} type="button" onClick={() => setStatus(s)} className={cx("shrink-0 h-8 px-3 rounded-full text-[13px] font-medium", status === s ? "bg-accent text-black" : "text-muted hover:text-ink")}>{l}</button>
          ))}
          <span className="flex-1" />
          {cat === "all" && (
            <button type="button" onClick={() => setGrouped(!grouped)} className={cx("shrink-0 h-8 px-3 rounded-full text-[13px] font-medium border", grouped ? "border-ink" : "border-line text-muted")}>Group by category</button>
          )}
          <select value={sort} onChange={(e) => setSort(e.target.value as Sort)} aria-label="Sort" className="shrink-0 h-8 rounded-full border border-line bg-bg px-3 text-[13px]">
            <option value="recent">Newest</option>
            <option value="most">Most worn</option>
            <option value="least">Least worn</option>
            <option value="color">By color</option>
            <option value="name">A–Z</option>
          </select>
        </div>
      </div>

      {/* Grid */}
      <div className="px-4 md:px-8 py-4">
        {list.length === 0 ? (
          items.length === 0 ? (
            <Empty title="Your closet is empty">Snap a photo of a piece of clothing and Fynn will tag it for you.<div className="mt-5"><Button variant="accent" onClick={onAdd}><Icon name="camera" /> Add first item</Button></div></Empty>
          ) : (
            <Empty title="Nothing matches" icon="search">Try fewer filters.<div className="mt-5"><Button variant="outline" onClick={() => { setF(EMPTY); setQ(""); setStatus("all"); setCat("all"); }}>Clear all filters</Button></div></Empty>
          )
        ) : (
          groups.map((g) => (
            <section key={g.key} className="mb-8">
              {g.label && <h2 className="font-display text-2xl mb-3 flex items-baseline gap-2">{g.label}<span className="text-sm text-muted font-sans">{g.items.length}</span></h2>}
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 md:gap-4">
                {g.items.map((i, k) => <ItemCard key={i.id} item={i} index={k} onOpen={() => setOpenId(i.id)} onFav={() => updateItem(i.id, { favorite: !i.favorite })} />)}
              </div>
            </section>
          ))
        )}
      </div>

      <FilterSheet open={filterOpen} onClose={() => setFilterOpen(false)} f={f} setF={setF} count={list.length} />
      <ItemDetail id={openId} onClose={() => setOpenId(null)} />
    </div>
  );
}

function ItemCard({ item, onOpen, onFav, index }: { item: GarmentItem; onOpen: () => void; onFav: () => void; index: number }) {
  const out = item.availability !== "available";
  return (
    <article className="group relative animate-rise" style={{ animationDelay: `${Math.min(index, 12) * 25}ms` }}>
      <button type="button" onClick={onOpen} className="block w-full text-left" aria-label={`Open ${item.name}`}>
        <div className={cx("card-tile relative aspect-[4/5] rounded-[22px] overflow-hidden transition-transform duration-300 group-hover:-translate-y-0.5", out && "opacity-55")}>
          <div className="absolute inset-0 p-[12%] flex items-center justify-center">
            <ItemVisual item={item} className="transition-transform duration-500 group-hover:scale-[1.04]" />
          </div>
          <div className="absolute left-2.5 bottom-2.5 flex flex-wrap gap-1">
            {out && <Badge tone="dark"><Icon name="wash" className="w-3.5 h-3.5" /> {item.availability === "laundry" ? "Laundry" : cap(item.availability)}</Badge>}
            {item.pattern !== "solid" && !out && <Badge tone="dark">{cap(item.pattern)}</Badge>}
          </div>
        </div>
        <div className="pt-2 px-1">
          <div className="flex items-center gap-1.5">
            <Swatch hex={item.color.dominant.hex} size="w-3 h-3" />
            {item.color.accents.slice(0, 2).map((a, i) => <Swatch key={i} hex={a.hex} size="w-3 h-3" />)}
            <span className="text-[12px] text-muted truncate">{item.color.dominant.name}</span>
          </div>
          <h3 className="text-[15px] font-medium leading-snug mt-0.5 line-clamp-2">{item.name}</h3>
          <p className="text-[12px] text-muted">Worn {item.wearCount}× · {fmtDate(item.lastWorn)}</p>
        </div>
      </button>
      <IconButton name="heart" label={item.favorite ? "Unfavorite" : "Favorite"} fill={item.favorite} onClick={onFav}
        className={cx("absolute top-1.5 right-1.5 !w-10 !h-10 hover:bg-black/5", item.favorite ? "text-[#e5484d]" : "text-ink/40")} />
    </article>
  );
}

function FilterSheet({ open, onClose, f, setF, count }: { open: boolean; onClose: () => void; f: Filters; setF: (f: Filters) => void; count: number }) {
  return (
    <Sheet open={open} onClose={onClose} title="Filter closet" footer={<>
      <Button variant="ghost" onClick={() => setF(EMPTY)}>Reset</Button>
      <Button onClick={onClose}>Show {count} items</Button>
    </>}>
      <div className="space-y-6">
        <section>
          <h4 className="text-[13px] font-semibold mb-2">Color family</h4>
          <div className="grid grid-cols-6 sm:grid-cols-9 gap-2">
            {COLOR_FAMILIES.map((c) => (
              <button key={c} type="button" onClick={() => setF({ ...f, colors: toggle(f.colors, c) })} aria-pressed={f.colors.includes(c)} className="flex flex-col items-center gap-1 text-[11px]">
                <span className={cx("w-10 h-10 rounded-full ring-1 ring-black/10 flex items-center justify-center transition", f.colors.includes(c) && "ring-[3px] ring-ink ring-offset-2 ring-offset-bg")} style={{ background: FAMILY_HEX[c] }}>
                  {f.colors.includes(c) && <Icon name="check" className={cx("w-4 h-4", ["white", "beige", "yellow", "metallic"].includes(c) ? "text-black" : "text-white")} />}
                </span>
                {cap(c)}
              </button>
            ))}
          </div>
        </section>
        <ChipGroup label="Pattern & texture" all={PATTERNS} sel={f.patterns} on={(v) => setF({ ...f, patterns: toggle(f.patterns, v) })} />
        <ChipGroup label="Fit / silhouette" all={FITS} sel={f.fits} on={(v) => setF({ ...f, fits: toggle(f.fits, v) })} />
        <ChipGroup label="Season" all={SEASONS} sel={f.seasons} on={(v) => setF({ ...f, seasons: toggle(f.seasons, v) })} />
        <section>
          <h4 className="text-[13px] font-semibold mb-2">Formality</h4>
          <Segmented<string>
            value={f.formality.length === 1 ? String(f.formality[0]) : "any"}
            onChange={(v) => setF({ ...f, formality: v === "any" ? [] : [Number(v)] })}
            options={[{ id: "any", label: "Any" }, ...[1, 2, 3, 4, 5].map((n) => ({ id: String(n), label: String(n) }))]}
          />
          <p className="text-[13px] text-muted mt-1.5">{f.formality.length === 1 ? FORMALITY_LABEL[f.formality[0] as 1] : "1 Lounge · 2 Casual · 3 Smart · 4 Business · 5 Formal"}</p>
        </section>
      </div>
    </Sheet>
  );
}

function ChipGroup<T extends string>({ label, all, sel, on }: { label: string; all: readonly T[]; sel: T[]; on: (v: T) => void }) {
  return (
    <section>
      <h4 className="text-[13px] font-semibold mb-2">{label}</h4>
      <div className="flex flex-wrap gap-2">{all.map((v) => <Chip key={v} active={sel.includes(v)} onClick={() => on(v)}>{cap(v)}</Chip>)}</div>
    </section>
  );
}

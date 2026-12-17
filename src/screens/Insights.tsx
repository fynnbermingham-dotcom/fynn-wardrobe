import { useMemo, useState } from "react";
import { useStore } from "../store";
import { CATEGORY_LABEL, FORMALITY_LABEL, type Category, type ColorFamily, type GarmentItem } from "../types";
import { Empty, ItemVisual, Segmented, cx, daysSince, fmtDate } from "../components/ui";
import { ItemDetail } from "./ItemDetail";

const FAMILY_SWATCH: Record<ColorFamily, string> = {
  black: "#111", white: "#f7f7f5", grey: "#9a9ca0", beige: "#d6c9ad", brown: "#8a5a3a", navy: "#1c2540",
  denim: "#5675a0", blue: "#2f56c7", teal: "#1f6f74", green: "#2f7a4d", olive: "#5d6033", yellow: "#efce2a",
  orange: "#e0762a", red: "#b3122a", pink: "#e98ab0", purple: "#6c3fb0", metallic: "#b9bcc2",
};
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1).replace(/-/g, " ");

interface Row { key: string; label: string; value: number; swatch?: string; note?: string }

function Bars({ rows, unit = "", total }: { rows: Row[]; unit?: string; total?: number }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <ul className="space-y-2">
      {rows.map((r) => (
        <li key={r.key} className="grid grid-cols-[minmax(0,7.5rem)_minmax(0,1fr)_4.75rem] items-center gap-3 group" title={`${r.label}: ${r.value}${unit}${total ? ` (${Math.round((r.value / total) * 100)}%)` : ""}`}>
          <span className="flex items-center gap-2 text-[14px] truncate">
            {r.swatch && <span className="w-3.5 h-3.5 rounded-full ring-1 ring-black/15 dark:ring-white/25 shrink-0" style={{ background: r.swatch }} />}
            <span className="truncate">{r.label}</span>
          </span>
          <span className="h-3 rounded-r-[4px] bg-surface overflow-hidden">
            <span className="block h-full bg-ink rounded-r-[4px] transition-all duration-700 group-hover:bg-accent" style={{ width: `${(r.value / max) * 100}%` }} />
          </span>
          <span className="text-[13px] tabular-nums text-muted text-right whitespace-nowrap">{r.value}{unit}{total ? <span className="hidden sm:inline"> · {Math.round((r.value / total) * 100)}%</span> : null}</span>
        </li>
      ))}
    </ul>
  );
}

export function Insights() {
  const { items, wearLog, outfits } = useStore();
  const [colorBy, setColorBy] = useState<"items" | "wears">("items");
  const [openId, setOpenId] = useState<string | null>(null);

  const stats = useMemo(() => {
    const totalWears = items.reduce((a, i) => a + i.wearCount, 0);
    const sorted = [...items].sort((a, b) => b.wearCount - a.wearCount);
    const most = sorted.slice(0, 5);
    const least = [...items].sort((a, b) => a.wearCount - b.wearCount || daysSince(b.lastWorn) - daysSince(a.lastWorn)).slice(0, 5);
    const dormant = items.filter((i) => daysSince(i.lastWorn) > 60);
    const fam = new Map<ColorFamily, { n: number; w: number }>();
    items.forEach((i) => {
      const f = fam.get(i.color.dominant.family) ?? { n: 0, w: 0 };
      f.n++; f.w += i.wearCount; fam.set(i.color.dominant.family, f);
    });
    const cats = (Object.keys(CATEGORY_LABEL) as Category[]).map((c) => ({ c, n: items.filter((i) => i.category === c).length }));
    const form = [1, 2, 3, 4, 5].map((f) => ({ f, n: items.filter((i) => i.formality === f).length }));
    const temps = (["warm", "neutral", "cool"] as const).map((t) => ({ t, n: items.filter((i) => i.color.temperature === t).length }));
    const patterns = new Map<string, number>();
    items.forEach((i) => patterns.set(i.pattern, (patterns.get(i.pattern) ?? 0) + 1));
    const last30 = wearLog.filter((w) => daysSince(w.date) <= 30);
    const used30 = new Set(last30.flatMap((w) => w.itemIds));
    return { totalWears, most, least, dormant, fam, cats, form, temps, patterns, used30, last30 };
  }, [items, wearLog]);

  if (!items.length) return <div className="px-4 md:px-8 pt-8"><Empty title="No data yet" icon="insights">Add a few pieces and log some outfits to see insights.</Empty></div>;

  const utilization = Math.round((stats.used30.size / items.length) * 100);
  const neutralShare = Math.round((stats.temps.find((t) => t.t === "neutral")!.n / items.length) * 100);
  const colorRows: Row[] = [...stats.fam.entries()]
    .map(([f, v]) => ({ key: f, label: cap(f), value: colorBy === "items" ? v.n : v.w, swatch: FAMILY_SWATCH[f] }))
    .sort((a, b) => b.value - a.value);
  const colorTotal = colorRows.reduce((a, r) => a + r.value, 0);
  const topColor = colorRows[0];

  return (
    <div className="px-4 md:px-8 pt-4 md:pt-8 pb-10">
      <header className="mb-6">
        <p className="text-sm text-muted">Wardrobe insights</p>
        <h1 className="font-display text-[40px] md:text-[52px] leading-[1.02] tracking-tight max-w-3xl">
          You wore {utilization}% of your closet in the last 30 days
        </h1>
      </header>

      {/* headline tiles */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-8">
        {[
          [String(items.length), "pieces in the closet", `${items.filter((i) => i.availability !== "available").length} unavailable right now`],
          [String(stats.totalWears), "total wears logged", `${stats.last30.length} outfits in the last 30 days`],
          [String(stats.dormant.length), "pieces unworn 60+ days", "candidates to restyle or donate"],
          [String(outfits.length), "saved looks", `${outfits.filter((o) => o.wornOn.length).length} worn at least once`],
        ].map(([n, l, s], k) => (
          <div key={l} className={cx("rounded-[22px] p-4 md:p-5", k === 0 ? "bg-accent text-black" : "bg-surface")}>
            <div className="font-display text-[40px] leading-none tabular-nums">{n}</div>
            <div className="font-medium mt-2 text-[15px]">{l}</div>
            <div className={cx("text-[13px] mt-0.5", k === 0 ? "text-black/70" : "text-muted")}>{s}</div>
          </div>
        ))}
      </div>

      <div className="grid lg:grid-cols-2 gap-8">
        <section>
          <div className="flex flex-wrap items-end justify-between gap-2 mb-1">
            <h2 className="font-display text-2xl">{topColor ? `${topColor.label} leads your palette` : "Color breakdown"}</h2>
            <Segmented value={colorBy} onChange={setColorBy} options={[{ id: "items", label: "Items" }, { id: "wears", label: "Wears" }]} />
          </div>
          <p className="text-[13px] text-muted mb-4">{neutralShare}% of pieces are neutral-toned, the backbone that makes statement colors work.</p>
          <Bars rows={colorRows} total={colorTotal} />
        </section>

        <section>
          <h2 className="font-display text-2xl mb-1">Category distribution</h2>
          <p className="text-[13px] text-muted mb-4">How your closet splits across outfit slots.</p>
          <Bars rows={stats.cats.filter((c) => c.n).map((c) => ({ key: c.c, label: CATEGORY_LABEL[c.c], value: c.n }))} total={items.length} />
          <h3 className="font-medium mt-6 mb-3">Formality spread</h3>
          <Bars rows={stats.form.map((f) => ({ key: String(f.f), label: `${f.f} ${FORMALITY_LABEL[f.f as 1]}`, value: f.n }))} total={items.length} />
        </section>

        <section>
          <h2 className="font-display text-2xl mb-4">Most worn</h2>
          <ItemList items={stats.most} onOpen={setOpenId} meta={(i) => `${i.wearCount}× · last ${fmtDate(i.lastWorn).toLowerCase()}`} />
        </section>

        <section>
          <h2 className="font-display text-2xl mb-4">Least worn</h2>
          <ItemList items={stats.least} onOpen={setOpenId} meta={(i) => `${i.wearCount}× · ${i.lastWorn ? `last ${fmtDate(i.lastWorn).toLowerCase()}` : "never worn"}`} />
        </section>

        <section className="lg:col-span-2">
          <h2 className="font-display text-2xl mb-4">Patterns & textures</h2>
          <div className="flex flex-wrap gap-2">
            {[...stats.patterns.entries()].sort((a, b) => b[1] - a[1]).map(([p, n]) => (
              <span key={p} className="rounded-full bg-surface px-3.5 h-9 inline-flex items-center gap-2 text-[14px]">{cap(p)} <span className="font-display text-lg leading-none">{n}</span></span>
            ))}
          </div>
        </section>
      </div>
      <ItemDetail id={openId} onClose={() => setOpenId(null)} />
    </div>
  );
}

function ItemList({ items, meta, onOpen }: { items: GarmentItem[]; meta: (i: GarmentItem) => string; onOpen: (id: string) => void }) {
  return (
    <ol className="space-y-2">
      {items.map((i, k) => (
        <li key={i.id}>
          <button type="button" onClick={() => onOpen(i.id)} className="w-full flex items-center gap-3 rounded-2xl p-2 hover:bg-surface text-left">
            <span className="font-display text-xl w-5 text-muted">{k + 1}</span>
            <span className="card-tile w-14 h-14 rounded-xl p-1.5 shrink-0"><ItemVisual item={i} /></span>
            <span className="min-w-0">
              <span className="block font-medium truncate">{i.name}</span>
              <span className="block text-[13px] text-muted">{meta(i)}</span>
            </span>
          </button>
        </li>
      ))}
    </ol>
  );
}

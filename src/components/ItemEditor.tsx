import { useState } from "react";
import {
  CATEGORIES, CATEGORY_LABEL, CUTS, FITS, FORMALITY_LABEL, NECKLINES, PATTERNS, SEASONS, SLEEVES,
  type Category, type ColorTemperature, type Formality, type GarmentItem, type Season, type Tier,
} from "../types";
import { buildColorCode, nameColor } from "../lib/color";
import { Chip, Field, Icon, Segmented, Swatch, Toggle, cx, inputCls, selectCls } from "./ui";

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1).replace(/-/g, " ");

export function ItemEditor({ item, onChange, compact }: { item: GarmentItem; onChange: (p: Partial<GarmentItem>) => void; compact?: boolean }) {
  const [tagInput, setTagInput] = useState("");
  const setShape = (p: Partial<GarmentItem["shape"]>) => onChange({ shape: { ...item.shape, ...p } });
  const setColor = (p: Partial<GarmentItem["color"]>) => onChange({ color: { ...item.color, ...p } });

  const changeDominant = (hex: string) => {
    const code = buildColorCode(hex, item.color.accents.map((a) => a.hex));
    onChange({ color: code });
  };
  const addTag = () => {
    const t = tagInput.trim().toLowerCase();
    if (t && !item.tags.includes(t)) onChange({ tags: [...item.tags, t] });
    setTagInput("");
  };
  const isBottomish = item.category === "bottom" || item.category === "onepiece";
  const hasUpper = ["top", "outerwear", "onepiece"].includes(item.category);

  return (
    <div className="space-y-6">
      {/* Identity */}
      <section className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="sm:col-span-2">
          <Field label="Name"><input className={inputCls} value={item.name} onChange={(e) => onChange({ name: e.target.value })} /></Field>
        </div>
        <Field label="Category">
          <select className={selectCls} value={item.category} onChange={(e) => {
            const c = e.target.value as Category;
            onChange({ category: c, subcategory: CATEGORIES[c][0] });
          }}>
            {(Object.keys(CATEGORIES) as Category[]).map((c) => <option key={c} value={c}>{CATEGORY_LABEL[c]}</option>)}
          </select>
        </Field>
        <Field label="Type">
          <select className={selectCls} value={item.subcategory} onChange={(e) => onChange({ subcategory: e.target.value })}>
            {CATEGORIES[item.category].map((s) => <option key={s} value={s}>{cap(s)}</option>)}
          </select>
        </Field>
      </section>

      {/* Color */}
      <section>
        <h4 className="text-[13px] font-semibold mb-2">Color code</h4>
        <div className="flex flex-wrap items-center gap-3">
          <label className="relative cursor-pointer">
            <Swatch hex={item.color.dominant.hex} size="w-12 h-12" />
            <input type="color" aria-label="Dominant color" value={item.color.dominant.hex} onChange={(e) => changeDominant(e.target.value)} className="absolute inset-0 opacity-0 cursor-pointer" />
          </label>
          <div className="min-w-0">
            <input
              className="font-medium bg-transparent outline-none border-b border-transparent focus:border-line text-[16px] w-40"
              value={item.color.dominant.name}
              onChange={(e) => setColor({ dominant: { ...item.color.dominant, name: e.target.value } })}
              aria-label="Color name"
            />
            <div className="text-[13px] text-muted font-mono">{item.color.dominant.hex.toUpperCase()} · {item.color.dominant.family}</div>
          </div>
          <div className="flex items-center gap-1.5 ml-auto">
            {item.color.accents.map((a, i) => (
              <button key={i} type="button" title={`Remove ${a.name}`} onClick={() => setColor({ accents: item.color.accents.filter((_, j) => j !== i) })} className="relative group">
                <Swatch hex={a.hex} size="w-8 h-8" />
                <span className="absolute -top-1 -right-1 hidden group-hover:flex w-4 h-4 rounded-full bg-ink text-bg items-center justify-center"><Icon name="close" className="w-3 h-3" /></span>
              </button>
            ))}
            {item.color.accents.length < 3 && (
              <label className="w-8 h-8 rounded-full border border-dashed border-line flex items-center justify-center cursor-pointer relative" title="Add accent color">
                <Icon name="plus" className="w-4 h-4" />
                <input type="color" aria-label="Add accent color" className="absolute inset-0 opacity-0 cursor-pointer"
                  onChange={(e) => setColor({ accents: [...item.color.accents, { hex: e.target.value, name: nameColor(e.target.value).name }] })} />
              </label>
            )}
          </div>
        </div>
        {!compact && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-3">
            <Field label="Temperature">
              <Segmented<ColorTemperature> value={item.color.temperature} onChange={(v) => setColor({ temperature: v })}
                options={["warm", "neutral", "cool"].map((t) => ({ id: t as ColorTemperature, label: cap(t) }))} className="w-full [&>button]:flex-1 [&>button]:px-2" />
            </Field>
            <Field label="Lightness">
              <Segmented<Tier> value={item.color.lightness} onChange={(v) => setColor({ lightness: v })}
                options={["low", "medium", "high"].map((t) => ({ id: t as Tier, label: t === "low" ? "Dark" : t === "medium" ? "Mid" : "Light" }))} className="w-full [&>button]:flex-1 [&>button]:px-2" />
            </Field>
            <Field label="Saturation">
              <Segmented<Tier> value={item.color.saturation} onChange={(v) => setColor({ saturation: v })}
                options={["low", "medium", "high"].map((t) => ({ id: t as Tier, label: t === "low" ? "Muted" : t === "medium" ? "Mid" : "Vivid" }))} className="w-full [&>button]:flex-1 [&>button]:px-2" />
            </Field>
          </div>
        )}
      </section>

      {/* Shape */}
      <section>
        <h4 className="text-[13px] font-semibold mb-2">Shape, fit & silhouette</h4>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Fit">
            <select className={selectCls} value={item.shape.fit} onChange={(e) => setShape({ fit: e.target.value as GarmentItem["shape"]["fit"] })}>
              {FITS.map((f) => <option key={f} value={f}>{cap(f)}</option>)}
            </select>
          </Field>
          {hasUpper && (
            <Field label="Neckline / collar">
              <select className={selectCls} value={item.shape.neckline} onChange={(e) => setShape({ neckline: e.target.value as GarmentItem["shape"]["neckline"] })}>
                {NECKLINES.map((f) => <option key={f} value={f}>{cap(f)}</option>)}
              </select>
            </Field>
          )}
          {hasUpper && (
            <Field label="Sleeve length">
              <select className={selectCls} value={item.shape.sleeve} onChange={(e) => setShape({ sleeve: e.target.value as GarmentItem["shape"]["sleeve"] })}>
                {SLEEVES.map((f) => <option key={f} value={f}>{cap(f)}</option>)}
              </select>
            </Field>
          )}
          {isBottomish && (
            <Field label="Cut">
              <select className={selectCls} value={item.shape.cut} onChange={(e) => setShape({ cut: e.target.value as GarmentItem["shape"]["cut"] })}>
                {CUTS.map((f) => <option key={f} value={f}>{cap(f)}</option>)}
              </select>
            </Field>
          )}
          {isBottomish && (
            <div className="col-span-2 sm:col-span-1 flex items-end">
              <Toggle on={!!item.shape.highWaisted} onChange={(v) => setShape({ highWaisted: v })} label="High-waisted" />
            </div>
          )}
        </div>
      </section>

      {/* Pattern */}
      <section>
        <h4 className="text-[13px] font-semibold mb-2">Pattern & texture</h4>
        <div className="flex flex-wrap gap-2">
          {PATTERNS.map((p) => <Chip key={p} active={item.pattern === p} onClick={() => onChange({ pattern: p })}>{cap(p)}</Chip>)}
        </div>
      </section>

      {/* Context */}
      <section className="space-y-4">
        <h4 className="text-[13px] font-semibold">Context</h4>
        <div className="flex flex-wrap gap-2">
          <Chip active={item.seasons.length === 0} onClick={() => onChange({ seasons: [] })}>All-season</Chip>
          {SEASONS.map((s) => (
            <Chip key={s} active={item.seasons.includes(s)} onClick={() => {
              const has = item.seasons.includes(s);
              const next = has ? item.seasons.filter((x) => x !== s) : [...item.seasons, s];
              onChange({ seasons: (next.length === 4 ? [] : next) as Season[] });
            }}>{cap(s)}</Chip>
          ))}
        </div>
        <Field label={`Formality: ${item.formality} · ${FORMALITY_LABEL[item.formality]}`}>
          <input type="range" min={1} max={5} step={1} value={item.formality} onChange={(e) => onChange({ formality: Number(e.target.value) as Formality })} className="w-full accent-current" />
          <div className="flex justify-between text-[12px] text-muted -mt-0.5"><span>Lounge</span><span>Casual</span><span>Smart</span><span>Business</span><span>Formal</span></div>
        </Field>
        <Field label={`Warmth: ${item.warmth} of 5`}>
          <input type="range" min={1} max={5} step={1} value={item.warmth} onChange={(e) => onChange({ warmth: Number(e.target.value) as GarmentItem["warmth"] })} className="w-full accent-current" />
        </Field>
        <Toggle on={!!item.waterproof} onChange={(v) => onChange({ waterproof: v })} label="Waterproof / rain-ready" />
      </section>

      {/* Tags */}
      <section>
        <h4 className="text-[13px] font-semibold mb-2">Tags</h4>
        <div className="flex flex-wrap gap-2 mb-2">
          {item.tags.map((t) => (
            <button key={t} type="button" onClick={() => onChange({ tags: item.tags.filter((x) => x !== t) })} className="inline-flex items-center gap-1 rounded-full bg-surface px-3 h-8 text-sm" aria-label={`Remove tag ${t}`}>
              #{t} <Icon name="close" className="w-3.5 h-3.5 opacity-60" />
            </button>
          ))}
        </div>
        <form onSubmit={(e) => { e.preventDefault(); addTag(); }} className="flex gap-2">
          <input className={inputCls} placeholder="Add a tag, e.g. office" value={tagInput} onChange={(e) => setTagInput(e.target.value)} />
          <button type="submit" className={cx("shrink-0 h-11 px-4 rounded-xl border border-line text-sm")}>Add</button>
        </form>
      </section>

      {!compact && (
        <section className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Field label="Brand"><input className={inputCls} value={item.brand ?? ""} onChange={(e) => onChange({ brand: e.target.value })} /></Field>
          <Field label="Notes"><input className={inputCls} value={item.notes ?? ""} onChange={(e) => onChange({ notes: e.target.value })} /></Field>
        </section>
      )}
    </div>
  );
}

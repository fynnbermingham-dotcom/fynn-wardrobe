import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { kvGet, kvSet, lsGet, lsSet } from "./lib/db";
import { localDate, sampleItems, sampleOutfits, sampleWearLog } from "./data/sampleWardrobe";
import type { AISettings, GarmentItem, OutfitCombination, WardrobeExport, WearLog } from "./types";

export const DEFAULT_AI: AISettings = {
  provider: "offline",
  claudeKey: "",
  claudeModel: "claude-opus-5-5",
  geminiKey: "",
  geminiModel: "gemini-3-flash-preview",
  removeBackground: true,
  onDeviceModels: true,
  autoCapture: false,
};

export interface Toast { id: number; text: string; action?: { label: string; run: () => void } }

interface Store {
  ready: boolean;
  items: GarmentItem[];
  outfits: OutfitCombination[];
  wearLog: WearLog[];
  ai: AISettings;
  setAI: (p: Partial<AISettings>) => void;
  addItems: (it: GarmentItem[]) => void;
  updateItem: (id: string, p: Partial<GarmentItem>) => void;
  deleteItem: (id: string) => void;
  saveOutfit: (o: OutfitCombination) => void;
  updateOutfit: (id: string, p: Partial<OutfitCombination>) => void;
  deleteOutfit: (id: string) => void;
  logWear: (itemIds: string[], outfitId?: string, date?: string) => void;
  unlogWear: (date: string, outfitId?: string, itemIds?: string[]) => void;
  exportData: () => WardrobeExport;
  importData: (d: WardrobeExport, mode: "replace" | "merge") => void;
  loadSamples: () => void;
  clearAll: () => void;
  toasts: Toast[];
  toast: (text: string, action?: Toast["action"]) => void;
  dismissToast: (id: number) => void;
  byId: Map<string, GarmentItem>;
}

const Ctx = createContext<Store | null>(null);

export function useStore() {
  const s = useContext(Ctx);
  if (!s) throw new Error("Store missing");
  return s;
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [items, setItems] = useState<GarmentItem[]>([]);
  const [outfits, setOutfits] = useState<OutfitCombination[]>([]);
  const [wearLog, setWearLog] = useState<WearLog[]>([]);
  const [ai, setAIState] = useState<AISettings>(() => lsGet("ai", DEFAULT_AI));
  const [toasts, setToasts] = useState<Toast[]>([]);
  const tid = useRef(0);

  // load
  useEffect(() => {
    (async () => {
      const seeded = await kvGet<boolean>("seeded");
      const [i, o, w] = await Promise.all([
        kvGet<GarmentItem[]>("items"), kvGet<OutfitCombination[]>("outfits"), kvGet<WearLog[]>("wearLog"),
      ]);
      if (!seeded && !i?.length) {
        setItems(sampleItems()); setOutfits(sampleOutfits()); setWearLog(sampleWearLog());
        kvSet("seeded", true);
      } else {
        setItems(i ?? []); setOutfits(o ?? []); setWearLog(w ?? []);
      }
      setReady(true);
    })();
  }, []);

  // persist
  useEffect(() => { if (ready) kvSet("items", items); }, [items, ready]);
  useEffect(() => { if (ready) kvSet("outfits", outfits); }, [outfits, ready]);
  useEffect(() => { if (ready) kvSet("wearLog", wearLog); }, [wearLog, ready]);

  const setAI = useCallback((p: Partial<AISettings>) => {
    setAIState((a) => { const n = { ...a, ...p }; lsSet("ai", n); return n; });
  }, []);

  const dismissToast = useCallback((id: number) => setToasts((t) => t.filter((x) => x.id !== id)), []);
  const toast = useCallback((text: string, action?: Toast["action"]) => {
    const id = ++tid.current;
    setToasts((t) => [...t.slice(-2), { id, text, action }]);
    setTimeout(() => dismissToast(id), action ? 6000 : 3200);
  }, [dismissToast]);

  const addItems = useCallback((it: GarmentItem[]) => setItems((x) => [...it, ...x]), []);
  const updateItem = useCallback((id: string, p: Partial<GarmentItem>) =>
    setItems((x) => x.map((i) => (i.id === id ? { ...i, ...p } : i))), []);

  const deleteItem = useCallback((id: string) => {
    let removed: GarmentItem | undefined;
    let idx = -1;
    setItems((x) => { idx = x.findIndex((i) => i.id === id); removed = x[idx]; return x.filter((i) => i.id !== id); });
    setTimeout(() => {
      if (removed) toast(`Removed ${removed.name}`, {
        label: "Undo",
        run: () => setItems((x) => { const n = [...x]; n.splice(Math.max(0, idx), 0, removed!); return n; }),
      });
    });
  }, [toast]);

  const saveOutfit = useCallback((o: OutfitCombination) => setOutfits((x) => [o, ...x]), []);
  const updateOutfit = useCallback((id: string, p: Partial<OutfitCombination>) =>
    setOutfits((x) => x.map((o) => (o.id === id ? { ...o, ...p } : o))), []);
  const deleteOutfit = useCallback((id: string) => {
    let removed: OutfitCombination | undefined;
    setOutfits((x) => { removed = x.find((o) => o.id === id); return x.filter((o) => o.id !== id); });
    setTimeout(() => { if (removed) toast(`Deleted “${removed.name}”`, { label: "Undo", run: () => setOutfits((x) => [removed!, ...x]) }); });
  }, [toast]);

  const logWear = useCallback((itemIds: string[], outfitId?: string, date = localDate()) => {
    setWearLog((w) => [...w, { date, outfitId, itemIds }]);
    setItems((x) => x.map((i) => itemIds.includes(i.id)
      ? { ...i, wearCount: i.wearCount + 1, lastWorn: !i.lastWorn || i.lastWorn < date ? date : i.lastWorn }
      : i));
    if (outfitId) setOutfits((x) => x.map((o) => (o.id === outfitId ? { ...o, wornOn: [...o.wornOn, date] } : o)));
  }, []);

  const unlogWear = useCallback((date: string, outfitId?: string, itemIds?: string[]) => {
    setWearLog((w) => {
      const i = w.findIndex((e) => e.date === date && e.outfitId === outfitId && (!itemIds || e.itemIds.join() === itemIds.join()));
      if (i < 0) return w;
      const entry = w[i];
      setItems((x) => x.map((it) => (entry.itemIds.includes(it.id) ? { ...it, wearCount: Math.max(0, it.wearCount - 1) } : it)));
      if (outfitId) setOutfits((x) => x.map((o) => {
        if (o.id !== outfitId) return o;
        const k = o.wornOn.lastIndexOf(date);
        return k < 0 ? o : { ...o, wornOn: o.wornOn.filter((_, j) => j !== k) };
      }));
      return w.filter((_, j) => j !== i);
    });
  }, []);

  const exportData = useCallback((): WardrobeExport => ({
    app: "fynn", version: 1, exportedAt: new Date().toISOString(), items, outfits, wearLog,
  }), [items, outfits, wearLog]);

  const importData = useCallback((d: WardrobeExport, mode: "replace" | "merge") => {
    if (d?.app !== "fynn" || !Array.isArray(d.items)) throw new Error("That file isn't a Fynn wardrobe export.");
    if (mode === "replace") {
      setItems(d.items); setOutfits(d.outfits ?? []); setWearLog(d.wearLog ?? []);
    } else {
      setItems((x) => { const ids = new Set(x.map((i) => i.id)); return [...d.items.filter((i) => !ids.has(i.id)), ...x]; });
      setOutfits((x) => { const ids = new Set(x.map((i) => i.id)); return [...(d.outfits ?? []).filter((i) => !ids.has(i.id)), ...x]; });
      setWearLog((x) => [...x, ...(d.wearLog ?? [])]);
    }
  }, []);

  const loadSamples = useCallback(() => {
    setItems((x) => { const ids = new Set(x.map((i) => i.id)); return [...x, ...sampleItems().filter((i) => !ids.has(i.id))]; });
    setOutfits((x) => { const ids = new Set(x.map((i) => i.id)); return [...x, ...sampleOutfits().filter((i) => !ids.has(i.id))]; });
  }, []);

  const clearAll = useCallback(() => { setItems([]); setOutfits([]); setWearLog([]); }, []);

  const byId = useMemo(() => new Map(items.map((i) => [i.id, i])), [items]);

  const value: Store = {
    ready, items, outfits, wearLog, ai, setAI, addItems, updateItem, deleteItem, saveOutfit, updateOutfit,
    deleteOutfit, logWear, unlogWear, exportData, importData, loadSamples, clearAll, toasts, toast, dismissToast, byId,
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

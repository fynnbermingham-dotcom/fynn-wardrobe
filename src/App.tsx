import { useEffect, useState } from "react";
import { StoreProvider, useStore } from "./store";
import { Closet } from "./screens/Closet";
import { Studio, type StudioSeed } from "./screens/Studio";
import { Looks } from "./screens/Looks";
import { Insights } from "./screens/Insights";
import { AISetup, type ThemePref } from "./screens/AISetup";
import { AddItem } from "./screens/AddItem";
import { Icon, cx } from "./components/ui";
import { slotOf } from "./lib/outfitEngine";
import { lsGet, lsSet } from "./lib/db";
import type { OutfitCombination, Slot } from "./types";

type Route = "closet" | "studio" | "looks" | "insights" | "ai-setup";
const ROUTES: Route[] = ["closet", "studio", "looks", "insights", "ai-setup"];
const NAV: { id: Route; label: string; icon: string }[] = [
  { id: "closet", label: "Closet", icon: "closet" },
  { id: "studio", label: "Studio", icon: "studio" },
  { id: "looks", label: "Lookbook", icon: "looks" },
  { id: "insights", label: "Insights", icon: "insights" },
];

function readHash(): Route {
  const h = location.hash.replace("#", "") as Route;
  return ROUTES.includes(h) ? h : "closet";
}

function Shell() {
  const { ready, byId, toasts, dismissToast } = useStore();
  const [route, setRoute] = useState<Route>(readHash);
  const [addOpen, setAddOpen] = useState(false);
  const [seed, setSeed] = useState<StudioSeed | undefined>();
  const [theme, setThemeState] = useState<ThemePref>(() => lsGet<{ v: ThemePref }>("theme", { v: "auto" }).v);

  const go = (r: Route) => {
    setRoute(r);
    try { if (location.hash !== "#" + r) history.replaceState(null, "", "#" + r); } catch { location.hash = r; }
    window.scrollTo({ top: 0 });
  };

  useEffect(() => {
    const on = () => setRoute(readHash());
    window.addEventListener("hashchange", on);
    return () => window.removeEventListener("hashchange", on);
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === "auto") root.removeAttribute("data-theme");
    else root.setAttribute("data-theme", theme);
    lsSet("theme", { v: theme });
  }, [theme]);

  // cross-screen actions
  useEffect(() => {
    const style = (e: Event) => {
      const id = (e as CustomEvent<string>).detail;
      const it = byId.get(id);
      if (!it) return;
      const s = slotOf(it);
      setSeed({ nonce: Date.now(), items: { [s]: id }, lock: [s] });
      go("studio");
    };
    const studio = (e: Event) => {
      const o = (e as CustomEvent<OutfitCombination>).detail;
      setSeed({ nonce: Date.now(), items: { ...o.items }, lock: Object.keys(o.items) as Slot[], occasion: o.occasion });
      go("studio");
    };
    window.addEventListener("fynn:style", style);
    window.addEventListener("fynn:studio", studio);
    return () => { window.removeEventListener("fynn:style", style); window.removeEventListener("fynn:studio", studio); };
  }, [byId]);

  return (
    <div className="min-h-dvh md:pl-[88px] lg:pl-[220px]">
      {/* desktop rail */}
      <nav className="hidden md:flex fixed inset-y-0 left-0 z-40 w-[88px] lg:w-[220px] flex-col border-r border-line bg-bg px-3 lg:px-5 py-6 gap-1" aria-label="Main">
        <div className="font-display text-[34px] leading-none mb-8 px-2 lg:px-3 text-center lg:text-left">
          <span className="lg:hidden">F</span><span className="hidden lg:inline">Fynn</span>
          <span className="inline-block w-2 h-2 rounded-full bg-accent ml-0.5 align-baseline" />
        </div>
        <button type="button" onClick={() => setAddOpen(true)} className="mb-4 h-12 rounded-full bg-accent text-black font-medium inline-flex items-center justify-center gap-2 active:scale-95 transition">
          <Icon name="plus" /><span className="hidden lg:inline">Add item</span>
        </button>
        {NAV.map((n) => (
          <button key={n.id} type="button" onClick={() => go(n.id)} aria-current={route === n.id ? "page" : undefined}
            className={cx("h-12 rounded-2xl flex items-center justify-center lg:justify-start gap-3 px-3 text-[15px] transition", route === n.id ? "bg-ink text-bg" : "hover:bg-surface")}>
            <Icon name={n.icon} /><span className="hidden lg:inline">{n.label}</span>
          </button>
        ))}
        <span className="flex-1" />
        <button type="button" onClick={() => go("ai-setup")} aria-current={route === "ai-setup" ? "page" : undefined}
          className={cx("h-12 rounded-2xl flex items-center justify-center lg:justify-start gap-3 px-3 text-[15px]", route === "ai-setup" ? "bg-ink text-bg" : "hover:bg-surface")}>
          <Icon name="gear" /><span className="hidden lg:inline">AI & data</span>
        </button>
      </nav>

      {/* mobile top bar */}
      <div className="md:hidden flex items-center justify-between px-4 pt-[max(10px,env(safe-area-inset-top))] pb-1">
        <div className="font-display text-[26px] leading-none">Fynn<span className="inline-block w-1.5 h-1.5 rounded-full bg-accent ml-0.5" /></div>
        <button type="button" onClick={() => go("ai-setup")} aria-label="AI & data settings" className={cx("w-11 h-11 rounded-full flex items-center justify-center", route === "ai-setup" ? "bg-ink text-bg" : "")}><Icon name="gear" /></button>
      </div>

      <main className="pb-[calc(84px+env(safe-area-inset-bottom))] md:pb-0 pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)]">
        {!ready ? (
          <div className="p-10 text-muted">Opening your closet…</div>
        ) : route === "closet" ? <Closet onAdd={() => setAddOpen(true)} />
          : route === "studio" ? <Studio seed={seed} />
          : route === "looks" ? <Looks />
          : route === "insights" ? <Insights />
          : <AISetup theme={theme} setTheme={setThemeState} />}
      </main>

      {/* mobile tab bar */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-bg/92 backdrop-blur-xl border-t border-line pb-[env(safe-area-inset-bottom)]" aria-label="Main">
        <div className="grid grid-cols-5 h-16 items-center">
          {NAV.slice(0, 2).map((n) => <Tab key={n.id} n={n} active={route === n.id} onClick={() => go(n.id)} />)}
          <div className="flex justify-center">
            <button type="button" onClick={() => setAddOpen(true)} aria-label="Add item" className="w-14 h-14 -mt-5 rounded-full bg-accent text-black shadow-lg flex items-center justify-center active:scale-90 transition">
              <Icon name="plus" className="w-7 h-7" />
            </button>
          </div>
          {NAV.slice(2).map((n) => <Tab key={n.id} n={n} active={route === n.id} onClick={() => go(n.id)} />)}
        </div>
      </nav>

      <AddItem open={addOpen} onClose={() => setAddOpen(false)} onSetup={() => { setAddOpen(false); go("ai-setup"); }} />

      {/* toasts */}
      <div className="fixed z-[70] left-1/2 -translate-x-1/2 top-[calc(10px+env(safe-area-inset-top))] md:top-auto md:bottom-6 flex flex-col gap-2 items-center w-[min(92vw,420px)] pointer-events-none" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className="pointer-events-auto w-full rounded-2xl bg-ink text-bg px-4 py-3 shadow-xl flex items-center gap-3 animate-rise">
            <span className="flex-1 text-[15px]">{t.text}</span>
            {t.action && <button type="button" className="font-medium text-accent h-9 px-2" onClick={() => { t.action!.run(); dismissToast(t.id); }}>{t.action.label}</button>}
          </div>
        ))}
      </div>
    </div>
  );
}

function Tab({ n, active, onClick }: { n: { label: string; icon: string }; active: boolean; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} aria-current={active ? "page" : undefined} className={cx("flex flex-col items-center justify-center gap-0.5 h-full text-[11px]", active ? "text-ink" : "text-muted")}>
      <span className={cx("w-12 h-7 rounded-full flex items-center justify-center transition", active && "bg-accent text-black")}><Icon name={n.icon} className="w-[22px] h-[22px]" /></span>
      {n.label}
    </button>
  );
}

export default function App() {
  return (
    <StoreProvider>
      <Shell />
    </StoreProvider>
  );
}

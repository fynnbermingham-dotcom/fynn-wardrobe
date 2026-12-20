import Anthropic from "@anthropic-ai/sdk";
import { useRef, useState } from "react";
import { useStore } from "../store";
import { listGeminiModels } from "../lib/vision";
import type { VisionProvider, WardrobeExport } from "../types";
import { Button, Field, Icon, Segmented, Toggle, cx, inputCls, selectCls } from "../components/ui";

const CLAUDE_MODELS = [
  { id: "claude-opus-5-5", label: "Claude Opus 5.5 (best accuracy)" },
  { id: "claude-sonnet-5-5", label: "Claude Sonnet 5.5 (fast, lower cost)" },
  { id: "claude-haiku-5-5", label: "Claude Haiku 5.5 (cheapest, bulk uploads)" },
];

export type ThemePref = "auto" | "light" | "dark";

export function AISetup({ theme, setTheme }: { theme: ThemePref; setTheme: (t: ThemePref) => void }) {
  const { ai, setAI, exportData, importData, loadSamples, clearAll, toast, items } = useStore();
  const [show, setShow] = useState(false);
  const [test, setTest] = useState<{ ok: boolean; msg: string } | null>(null);
  const [testing, setTesting] = useState(false);
  const [gModels, setGModels] = useState<string[]>([]);
  const [confirmClear, setConfirmClear] = useState(false);
  const [exportText, setExportText] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [importMode, setImportMode] = useState<"merge" | "replace">("merge");

  const runTest = async () => {
    setTesting(true); setTest(null);
    try {
      if (ai.provider === "claude") {
        const c = new Anthropic({ apiKey: ai.claudeKey, dangerouslyAllowBrowser: true, maxRetries: 0 });
        const m = await c.models.retrieve(ai.claudeModel);
        setTest({ ok: true, msg: `Connected. ${m.display_name} is ready for vision tagging.` });
      } else if (ai.provider === "gemini") {
        const ms = await listGeminiModels(ai.geminiKey);
        setGModels(ms);
        setTest({ ok: ms.includes(ai.geminiModel), msg: ms.includes(ai.geminiModel) ? `Connected. ${ai.geminiModel} is available.` : `Key works, but “${ai.geminiModel}” isn't in your model list. Pick one below.` });
      }
    } catch (e) {
      const msg = e instanceof Anthropic.AuthenticationError ? "The key was rejected." : e instanceof Anthropic.NotFoundError ? "That model isn't available to this key." : e instanceof Error ? e.message : String(e);
      setTest({ ok: false, msg: /fetch|network|connection/i.test(msg) ? "Couldn't reach the API from here. In the claude.ai preview, outside calls are blocked; run the app from its own address (see README) and it will connect." : msg });
    } finally { setTesting(false); }
  };

  const doExport = () => {
    const json = JSON.stringify(exportData(), null, 1);
    try {
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([json], { type: "application/json" }));
      a.download = `fynn-wardrobe-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a); a.click(); a.remove();
    } catch { /* downloads blocked */ }
    setExportText(json);
  };

  const onImport = async (f?: File) => {
    if (!f) return;
    try {
      const d = JSON.parse(await f.text()) as WardrobeExport;
      importData(d, importMode);
      toast(`Imported ${d.items.length} items`);
    } catch (e) {
      toast(e instanceof Error ? e.message : "Import failed");
    }
  };

  const providers: { id: VisionProvider; title: string; sub: string }[] = [
    { id: "claude", title: "Claude", sub: "Anthropic API · structured JSON output" },
    { id: "gemini", title: "Gemini", sub: "Google AI Studio key" },
    { id: "offline", title: "On-device", sub: "No key. On-device AI models + color analysis" },
  ];

  return (
    <div className="px-4 md:px-8 pt-4 md:pt-8 pb-12 max-w-3xl">
      <header className="mb-6">
        <p className="text-sm text-muted">Settings</p>
        <h1 className="font-display text-[40px] md:text-[52px] leading-[1.02] tracking-tight">AI & data</h1>
      </header>

      <section className="mb-10">
        <h2 className="font-display text-2xl mb-1">Vision tagging</h2>
        <p className="text-muted text-[15px] mb-4">Pick who reads your garment photos. The model returns strict JSON matching the GarmentItem schema, which fills color hex codes, fit, pattern and context tags in one step. If a call fails or you're offline, on-device tagging takes over.</p>
        <div className="grid sm:grid-cols-3 gap-2.5">
          {providers.map((p) => (
            <button key={p.id} type="button" onClick={() => { setAI({ provider: p.id }); setTest(null); }} aria-pressed={ai.provider === p.id}
              className={cx("rounded-2xl p-4 text-left border-2 transition", ai.provider === p.id ? "border-ink bg-surface" : "border-line hover:border-ink/40")}>
              <div className="flex items-center justify-between"><span className="font-medium text-[17px]">{p.title}</span>{ai.provider === p.id && <Icon name="check" />}</div>
              <div className="text-[13px] text-muted mt-1">{p.sub}</div>
            </button>
          ))}
        </div>

        {ai.provider === "claude" && (
          <div className="mt-5 space-y-4">
            <Field label="Anthropic API key" hint={<>Create one in the <a className="underline" href="https://platform.claude.com/settings/keys" target="_blank" rel="noreferrer">Claude Console</a>. It's stored only in this browser and sent only to api.anthropic.com.</>}>
              <KeyInput value={ai.claudeKey} onChange={(v) => setAI({ claudeKey: v })} show={show} setShow={setShow} placeholder="sk-ant-…" />
            </Field>
            <Field label="Model">
              <select className={selectCls} value={ai.claudeModel} onChange={(e) => setAI({ claudeModel: e.target.value })}>
                {CLAUDE_MODELS.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
              </select>
            </Field>
          </div>
        )}
        {ai.provider === "gemini" && (
          <div className="mt-5 space-y-4">
            <Field label="Gemini API key" hint={<>Create one in <a className="underline" href="https://aistudio.google.com/apikey" target="_blank" rel="noreferrer">Google AI Studio</a>. Stored only in this browser and sent only to generativelanguage.googleapis.com. A free key works: Google gives each key a small daily allowance (Flash-Lite models allow the most photos), and when it runs out Fynn tags on-device instead. A Gemini app subscription (Google AI Pro) does not include an API key.</>}>
              <KeyInput value={ai.geminiKey} onChange={(v) => setAI({ geminiKey: v })} show={show} setShow={setShow} placeholder="AIza…" />
            </Field>
            <Field label="Model" hint="Any vision-capable Gemini model. Test the key to load the list your account can use.">
              {gModels.length ? (
                <select className={selectCls} value={ai.geminiModel} onChange={(e) => setAI({ geminiModel: e.target.value })}>
                  {!gModels.includes(ai.geminiModel) && <option value={ai.geminiModel}>{ai.geminiModel}</option>}
                  {gModels.map((m) => <option key={m} value={m}>{m}</option>)}
                </select>
              ) : (
                <input className={inputCls} value={ai.geminiModel} onChange={(e) => setAI({ geminiModel: e.target.value.trim() })} />
              )}
            </Field>
          </div>
        )}
        {ai.provider !== "offline" && (
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <Button variant="outline" onClick={runTest} disabled={testing || !(ai.provider === "claude" ? ai.claudeKey : ai.geminiKey)}>{testing ? "Testing…" : "Test connection"}</Button>
            {test && <span className={cx("text-[14px]", test.ok ? "text-[#2fb36b]" : "text-warn")}>{test.msg}</span>}
          </div>
        )}
        <div className="mt-5 border-t border-line pt-3">
          <Toggle on={ai.removeBackground} onChange={(v) => setAI({ removeBackground: v })} label="Remove background and frame new photos" />
          <div className="mt-2"><Toggle on={ai.onDeviceModels !== false} onChange={(v) => setAI({ onDeviceModels: v })} label="Use on-device AI models (no key, about 120 MB downloaded once)" /></div>
          <p className="text-[13px] text-muted mt-1.5">Cuts the garment out with a tap-to-select segmenter and recognises the garment type (polo, t-shirt, hoodie, jeans, sneakers and 25 more), sleeves and prints with a fashion-trained model, right on your phone. Photos never leave the device. Turn off on slow connections to use quick color and shape heuristics only.</p>
        </div>
      </section>

      <section className="mb-10">
        <h2 className="font-display text-2xl mb-3">Appearance</h2>
        <Segmented value={theme} onChange={setTheme} options={[{ id: "auto", label: "Match device" }, { id: "light", label: "Light" }, { id: "dark", label: "Dark" }]} />
      </section>

      <section className="mb-10">
        <h2 className="font-display text-2xl mb-1">Your data</h2>
        <p className="text-muted text-[15px] mb-4">Everything lives on this device (IndexedDB). Export a JSON backup to move your wardrobe between phone and computer.</p>
        <div className="flex flex-wrap gap-2">
          <Button onClick={doExport}><Icon name="download" /> Export JSON</Button>
          <Button variant="outline" onClick={() => fileRef.current?.click()}><Icon name="upload" /> Import JSON</Button>
          <Segmented value={importMode} onChange={setImportMode} options={[{ id: "merge", label: "Merge" }, { id: "replace", label: "Replace" }]} />
          <input ref={fileRef} type="file" accept="application/json,.json" className="hidden" onChange={(e) => { onImport(e.target.files?.[0]); e.target.value = ""; }} />
        </div>
        {exportText && (
          <div className="mt-3">
            <div className="flex items-center justify-between mb-1">
              <span className="text-[13px] text-muted">If the download didn't start, copy the backup instead ({Math.round(exportText.length / 1024)} KB).</span>
              <Button variant="ghost" className="h-9 text-sm" onClick={async () => { try { await navigator.clipboard.writeText(exportText); toast("Backup copied"); } catch { toast("Copy blocked. Select the text and copy it manually."); } }}><Icon name="copy" /> Copy</Button>
            </div>
            <textarea readOnly value={exportText.slice(0, 20000) + (exportText.length > 20000 ? "\n…" : "")} className={cx(inputCls, "h-32 py-2 font-mono text-[12px]")} />
          </div>
        )}
        <div className="flex flex-wrap gap-2 mt-4">
          <Button variant="outline" onClick={() => { loadSamples(); toast("Sample wardrobe added"); }}>Load sample wardrobe</Button>
          {confirmClear ? (
            <>
              <Button variant="danger" onClick={() => { clearAll(); setConfirmClear(false); toast("Closet cleared"); }}>Yes, delete {items.length} items and all looks</Button>
              <Button variant="ghost" onClick={() => setConfirmClear(false)}>Cancel</Button>
            </>
          ) : (
            <Button variant="danger" onClick={() => setConfirmClear(true)}><Icon name="trash" /> Clear everything</Button>
          )}
        </div>
      </section>

      <section>
        <h2 className="font-display text-2xl mb-2">Install on iPhone</h2>
        <p className="text-muted text-[15px]">Open the app's own address in Safari, tap Share, then “Add to Home Screen”. It launches full screen, works offline and keeps your closet on the phone.</p>
      </section>
    </div>
  );
}

function KeyInput({ value, onChange, show, setShow, placeholder }: { value: string; onChange: (v: string) => void; show: boolean; setShow: (b: boolean) => void; placeholder: string }) {
  return (
    <div className="relative">
      <input type={show ? "text" : "password"} autoComplete="off" spellCheck={false} className={cx(inputCls, "pr-12 font-mono")} value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value.trim())} />
      <button type="button" onClick={() => setShow(!show)} className="absolute right-1 top-0 h-11 w-11 flex items-center justify-center text-muted" aria-label={show ? "Hide key" : "Show key"}><Icon name={show ? "eyeoff" : "eye"} /></button>
    </div>
  );
}

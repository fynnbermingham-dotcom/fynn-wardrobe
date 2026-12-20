/**
 * One-tap tag fixes are kept on this phone (never uploaded). They show where the on-device
 * tagging goes wrong and can later be exported as a test set to tune labels and thresholds.
 */
const KEY = "fynn.corrections";
export interface Correction { at: string; kind: "type" | "colour"; from: string; to: string; source?: string }

export function logCorrection(c: Omit<Correction, "at">) {
  try {
    const list: Correction[] = JSON.parse(localStorage.getItem(KEY) || "[]");
    list.push({ ...c, at: new Date().toISOString() });
    localStorage.setItem(KEY, JSON.stringify(list.slice(-300)));
  } catch { /* storage full or blocked: not important */ }
}

export function corrections(): Correction[] {
  try { return JSON.parse(localStorage.getItem(KEY) || "[]"); } catch { return []; }
}

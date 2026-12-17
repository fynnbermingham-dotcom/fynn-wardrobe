// Tiny IndexedDB key-value store with a localStorage / in-memory fallback.
const DB = "fynn-wardrobe";
const STORE = "kv";

let dbp: Promise<IDBDatabase> | null = null;
function open(): Promise<IDBDatabase> {
  if (dbp) return dbp;
  dbp = new Promise((res, rej) => {
    try {
      const r = indexedDB.open(DB, 1);
      r.onupgradeneeded = () => r.result.createObjectStore(STORE);
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    } catch (e) {
      rej(e);
    }
  });
  return dbp;
}

const mem = new Map<string, unknown>();

export async function kvGet<T>(key: string): Promise<T | undefined> {
  try {
    const db = await open();
    return await new Promise<T | undefined>((res, rej) => {
      const r = db.transaction(STORE).objectStore(STORE).get(key);
      r.onsuccess = () => res(r.result as T | undefined);
      r.onerror = () => rej(r.error);
    });
  } catch {
    try {
      const v = localStorage.getItem("fynn:" + key);
      return v ? (JSON.parse(v) as T) : (mem.get(key) as T | undefined);
    } catch {
      return mem.get(key) as T | undefined;
    }
  }
}

export async function kvSet(key: string, value: unknown): Promise<void> {
  mem.set(key, value);
  try {
    const db = await open();
    await new Promise<void>((res, rej) => {
      const tx = db.transaction(STORE, "readwrite");
      tx.objectStore(STORE).put(value, key);
      tx.oncomplete = () => res();
      tx.onerror = () => rej(tx.error);
    });
  } catch {
    try { localStorage.setItem("fynn:" + key, JSON.stringify(value)); } catch { /* quota / unavailable */ }
  }
}

export function lsGet<T>(key: string, fb: T): T {
  try {
    const v = localStorage.getItem("fynn:" + key);
    return v ? { ...fb, ...JSON.parse(v) } : fb;
  } catch {
    return fb;
  }
}

export function lsSet(key: string, v: unknown) {
  try { localStorage.setItem("fynn:" + key, JSON.stringify(v)); } catch { /* ignore */ }
}

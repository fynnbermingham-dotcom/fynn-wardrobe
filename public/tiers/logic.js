// Ranking rules, kept free of the page so they can be tested on their own.
export const TIERS = ["S", "A", "B", "C", "D", "E", "F"];
export const STORE_KEY = "fynn-tiers-v1"; // the main app is on the same site and can read this key

export const empty = () => ({ v: 1, tiers: Object.fromEntries(TIERS.map((t) => [t, []])), updated: null });

export function tierOf(state, id) {
  return TIERS.find((t) => state.tiers[t].includes(id)) ?? null;
}

export function countRanked(state, items) {
  return items.filter((i) => tierOf(state, i.id)).length;
}

export function remove(state, id) {
  const tiers = Object.fromEntries(TIERS.map((t) => [t, state.tiers[t].filter((x) => x !== id)]));
  return { ...state, tiers, updated: new Date().toISOString() };
}

/** Put an item in a tier. `before` / `after` name a neighbour, so a drop in a filtered list keeps its place in the full one. */
export function place(state, id, tier, { before = null, after = null } = {}) {
  if (!TIERS.includes(tier)) throw new Error("Unknown tier " + tier);
  const next = remove(state, id);
  const row = next.tiers[tier];
  let at = row.length;
  if (before !== null && row.includes(before)) at = row.indexOf(before);
  else if (after !== null && row.includes(after)) at = row.indexOf(after) + 1;
  row.splice(at, 0, id);
  return next;
}

/** The next item without a tier after `afterId`, starting again from the top. Null when all are ranked. */
export function nextUnranked(state, items, afterId = null) {
  const start = items.findIndex((i) => i.id === afterId) + 1;
  const order = [...items.slice(start), ...items.slice(0, start)];
  return order.find((i) => !tierOf(state, i.id)) ?? null;
}

/** Read a saved ranking. Drops unknown and repeated items; throws when the text is no ranking at all. */
export function parse(text, knownIds) {
  const raw = JSON.parse(text);
  if (!raw || typeof raw !== "object" || !raw.tiers || typeof raw.tiers !== "object") throw new Error("Not a ranking");
  const known = new Set(knownIds);
  const out = empty();
  for (const t of TIERS) {
    const row = Array.isArray(raw.tiers[t]) ? raw.tiers[t] : [];
    for (const entry of row) {
      const id = typeof entry === "object" && entry ? entry.id : entry;
      if (known.delete(id)) out.tiers[t].push(id);
    }
  }
  out.updated = typeof raw.updated === "string" ? raw.updated : null;
  return out;
}

/** The copy a person saves: names are included so the file can be read without the app. */
export function exportText(state, items) {
  const byId = new Map(items.map((i) => [i.id, i]));
  const tiers = Object.fromEntries(TIERS.map((t) => [t, state.tiers[t].map((id) => ({ id, name: byId.get(id)?.name, type: byId.get(id)?.type }))]));
  return JSON.stringify({ v: 1, app: "top-drawer", updated: state.updated, tiers }, null, 2);
}

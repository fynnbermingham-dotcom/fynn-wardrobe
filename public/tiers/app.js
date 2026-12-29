import { ITEMS, TYPES } from "./items.js";
import { TIERS, STORE_KEY, empty, tierOf, countRanked, remove, place, nextUnranked, parse, exportText } from "./logic.js";

// Written the way a care label would say it.
const CARE = {
  S: "Wear until it falls apart",
  A: "Wear often",
  B: "Wear with pleasure",
  C: "Wear now and then",
  D: "Wear when the rest is in the wash",
  E: "Keep at the back",
  F: "Do not wear",
};
const $ = (s, el = document) => el.querySelector(s);
const byId = new Map(ITEMS.map((i) => [i.id, i]));
const ids = ITEMS.map((i) => i.id);
const calm = matchMedia("(prefers-reduced-motion: reduce)");

let state = read();
let filter = TYPES.find((t) => nextUnranked(state, ofType(t.id)))?.id ?? "all";
let current = nextUnranked(state, ofType(filter));
let showBack = false;
const past = [];

function ofType(t) { return t === "all" ? ITEMS : ITEMS.filter((i) => i.type === t); }
function typeName(t) { return t === "all" ? "Everything" : TYPES.find((x) => x.id === t).name; }

function read() {
  try {
    const text = localStorage.getItem(STORE_KEY);
    return text ? parse(text, ids) : empty();
  } catch { return empty(); }
}
function write() {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); }
  catch { toast("This browser is not saving your ranking. Save a copy before you close it."); }
}
function commit(next, note) {
  past.push({ state, current, filter, note: $("#last").textContent });
  if (past.length > 100) past.shift();
  state = next;
  $("#last").textContent = note;
  write();
}
function undo() {
  const was = past.pop();
  if (!was) return;
  ({ state, current, filter } = was);
  showBack = false;
  $("#last").textContent = was.note;
  hideToast();
  write();
  render();
}

function el(tag, props = {}, ...kids) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k === "data") Object.assign(n.dataset, v);
    else if (k.startsWith("aria") || k === "role") n.setAttribute(k.replace("aria", "aria-").toLowerCase(), v);
    else n[k] = v;
  }
  n.append(...kids.filter((k) => k !== null));
  return n;
}
const photo = (item, back) => `img/${item.id}${back ? "b" : ""}.webp`;

/* ---------- swing tag ---------- */
function swingTag(item, { back = false, onFlip = null, heading = "h2", id = "" } = {}) {
  const img = el("img", { src: photo(item, back), alt: `${item.name}. ${item.note}.`, draggable: false });
  const text = el("div", { className: "tag-text" }, el(heading, { textContent: item.name, id }), el("p", { textContent: item.note }));
  const tag = el("article", { className: "tag" }, el("span", { className: "hole", ariaHidden: "true" }), el("div", { className: "tag-pic" }, img), text);
  if (item.alt && onFlip) tag.append(el("button", { type: "button", className: "flip", textContent: "Turn over", onclick: onFlip }));
  return tag;
}

/* ---------- rank ---------- */
function renderRank() {
  const hang = $("#hang");
  const group = ofType(filter);
  $("#rank").classList.toggle("is-done", !current);
  if (current) {
    hang.replaceChildren(swingTag(current, { back: showBack, onFlip: () => { showBack = !showBack; renderRank(); $(".flip", hang)?.focus(); } }));
    const after = nextUnranked(state, group, current.id);
    if (after && after !== current) new Image().src = photo(after);
  } else {
    const todo = TYPES.find((t) => nextUnranked(state, ofType(t.id)));
    const go = todo
      ? el("button", { type: "button", className: "satin", textContent: `Rank ${typeName(todo.id).toLowerCase()}`, onclick: () => pick(todo.id) })
      : null;
    const see = el("button", { type: "button", className: "satin see-list", textContent: "See the tier list", onclick: () => view("list") });
    hang.replaceChildren(el("div", { className: "tag done" }, el("span", { className: "hole", ariaHidden: "true" }),
      el("h2", { textContent: todo ? `${typeName(filter)}: all ranked` : `All ${ITEMS.length} ranked` }),
      el("p", { textContent: todo ? `${ITEMS.length - countRanked(state, ITEMS)} items to go in the rest of your wardrobe.` : "Every item has a tier. You can still move them around in the list." }), go, see));
  }
  const tier = current && tierOf(state, current.id);
  for (const b of $("#sizes").children) { b.disabled = !current; b.setAttribute("aria-pressed", String(b.dataset.tier === tier)); }
  $("#skip").hidden = !current || group.filter((i) => !tierOf(state, i.id)).length < 2;
  $("#undo").hidden = !past.length;
}

function rate(tier) {
  if (!current) return;
  const item = current;
  toss($("#hang .tag"), tier);
  commit(place(state, item.id, tier), `${item.name} is in ${tier}.`);
  current = nextUnranked(state, ofType(filter), item.id);
  showBack = false;
  render();
}
/** The ranked tag takes its tier colour and gets pulled off the rail; the next one is already there. */
function toss(tag, tier) {
  if (!tag || calm.matches) return;
  const box = tag.getBoundingClientRect();
  const copy = tag.cloneNode(true);
  copy.classList.add("tossed");
  copy.dataset.tier = tier;
  copy.setAttribute("aria-hidden", "true");
  copy.inert = true;
  Object.assign(copy.style, { left: box.left + "px", top: box.top + "px", width: box.width + "px", height: box.height + "px" });
  copy.append(el("b", { className: "sewn", textContent: tier }));
  document.body.append(copy);
  setTimeout(() => copy.remove(), 620);
}
function skip() {
  if (!current) return;
  current = nextUnranked(state, ofType(filter), current.id);
  showBack = false;
  renderRank();
}

/* ---------- type rail, tape ---------- */
function renderTypes() {
  const rail = $("#types");
  if (!rail.children.length) {
    for (const t of ["all", ...TYPES.map((x) => x.id)]) {
      rail.append(el("button", { type: "button", data: { type: t }, onclick: () => pick(t) }, typeName(t), el("span", {})));
    }
  }
  for (const b of rail.children) {
    const g = ofType(b.dataset.type), n = countRanked(state, g);
    const left = g.length - n;
    $("span", b).textContent = left ? `${left} left` : "done";
    b.setAttribute("aria-pressed", String(b.dataset.type === filter));
  }
}
function pick(t) {
  filter = t;
  current = nextUnranked(state, ofType(t));
  showBack = false;
  render();
  const rail = $("#types"), b = $(`[data-type="${t}"]`, rail);
  rail.scrollTo({ left: b.offsetLeft - 16, behavior: calm.matches ? "auto" : "smooth" });
}
function renderTape() {
  const n = countRanked(state, ITEMS), tape = $("#tape");
  tape.setAttribute("aria-valuemax", ITEMS.length);
  tape.setAttribute("aria-valuenow", n);
  tape.style.setProperty("--n", n / ITEMS.length);
  $(".tape-n").textContent = `${n} of ${ITEMS.length} ranked`;
}

/* ---------- tier list ---------- */
function piece(item) {
  const img = el("img", { src: `img/s/${item.id}.webp`, alt: "", draggable: false, width: item.w, height: item.h, loading: "lazy" });
  const t = tierOf(state, item.id);
  return el("button", { type: "button", className: "piece", data: { id: item.id }, title: item.name, ariaLabel: `${item.name}, ${t ? "tier " + t : "not ranked"}` }, img);
}
function renderList() {
  const show = new Set(ofType(filter).map((i) => i.id));
  const rows = TIERS.map((t) => {
    const got = state.tiers[t].filter((id) => show.has(id)).map((id) => byId.get(id));
    return el("section", { className: "row", data: { tier: t }, ariaLabel: `Tier ${t}` },
      el("h2", { className: "row-size" }, el("span", { textContent: t })),
      el("div", { className: "row-body" }, el("p", { className: "care", textContent: CARE[t] }), el("div", { className: "pieces" }, ...got.map(piece))));
  });
  const rest = ofType(filter).filter((i) => !tierOf(state, i.id));
  if (rest.length) {
    rows.push(el("section", { className: "row loose", data: { tier: "" }, ariaLabel: "Not ranked yet" },
      el("div", { className: "row-body" }, el("p", { className: "care", textContent: `Not ranked yet: ${rest.length}. Drag them up, or tap one to pick a tier.` }), el("div", { className: "pieces" }, ...rest.map(piece)))));
  }
  $("#rows").replaceChildren(...rows);
}

/* ---------- item sheet ---------- */
function openSheet(id) {
  const item = byId.get(id), sheet = $("#sheet");
  let back = false;
  const move = (t) => {
    sheet.close();
    if (t === tierOf(state, id)) return;
    commit(t ? place(state, id, t) : remove(state, id), t ? `${item.name} is in ${t}.` : `${item.name} has no tier.`);
    current = nextUnranked(state, ofType(filter), current && !tierOf(state, current.id) ? prevId(current.id) : null);
    render();
    toast(t ? `${item.name} is in ${t}` : `${item.name} is off the list`, true);
    $(`.piece[data-id="${id}"]`)?.focus({ preventScroll: true });
  };
  const draw = () => {
    const now = tierOf(state, id);
    const tag = swingTag(item, { back, onFlip: () => { back = !back; draw(); $(".flip", sheet)?.focus(); }, id: "sheet-name" });
    if (now) tag.dataset.tier = now;
    sheet.replaceChildren(tag, sizeLabels(move, now),
      el("div", { className: "sheet-end" },
        now ? el("button", { type: "button", className: "plain", textContent: "Take off the list", onclick: () => move(null) }) : null,
        el("button", { type: "button", className: "plain", textContent: "Close", onclick: () => sheet.close() })));
  };
  draw();
  sheet.showModal();
}
/** The id just before this one, so that a look for the next unranked item lands on it again. */
function prevId(id) {
  const g = ofType(filter), at = g.findIndex((i) => i.id === id);
  return at > 0 ? g[at - 1].id : null;
}
function sizeLabels(onPick, pressed = null) {
  return el("div", { className: "sizes", role: "group", ariaLabel: "Tier" }, ...TIERS.map((t) =>
    el("button", { type: "button", data: { tier: t }, ariaLabel: `${t}: ${CARE[t]}`, ariaPressed: String(t === pressed), title: CARE[t], onclick: () => onPick(t) }, t)));
}

/* ---------- drag ---------- */
let drag = null, justDragged = false;
$("#rows").addEventListener("pointerdown", (e) => {
  const p = e.target.closest(".piece");
  if (!p || e.button || drag) return;
  drag = { p, id: Number(p.dataset.id), x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, on: false, pointer: e.pointerId, touch: e.pointerType !== "mouse" };
  // On a phone a swipe must still scroll the page, so a drag starts with a short hold.
  if (drag.touch) drag.timer = setTimeout(lift, 230);
});
function lift() {
  if (!drag || drag.on) return;
  drag.on = true;
  const box = drag.p.getBoundingClientRect();
  drag.ghost = drag.p.cloneNode(true);
  drag.ghost.className = "piece ghost";
  drag.ghost.style.height = box.height + "px";
  drag.dx = box.left - drag.x0; drag.dy = box.top - drag.y0;
  document.body.append(drag.ghost);
  drag.p.classList.add("lifted");
  document.body.classList.add("dragging");
  if (drag.touch) navigator.vibrate?.(12);
  follow();
  scrollEdge();
}
function follow() {
  const { ghost, x, y, dx, dy, p } = drag;
  ghost.style.transform = `translate(${x + dx}px, ${y + dy}px) rotate(-4deg) scale(1.12)`;
  const row = document.elementFromPoint(x, y)?.closest?.(".row");
  for (const r of document.querySelectorAll(".row.over")) if (r !== row) r.classList.remove("over");
  if (!row) return;
  row.classList.add("over");
  const box = $(".pieces", row);
  const next = [...box.children].find((c) => {
    if (c === p) return false;
    const b = c.getBoundingClientRect();
    return y < b.top || (y < b.bottom && x < b.left + b.width / 2);
  });
  if (next ? next.previousElementSibling !== p : box.lastElementChild !== p) box.insertBefore(p, next ?? null);
}
function scrollEdge() {
  if (!drag?.on) return;
  const m = 90, v = drag.y < m ? drag.y - m : drag.y > innerHeight - m ? drag.y - innerHeight + m : 0;
  if (v) { const box = scroller(); box.scrollTop += v / 6; follow(); }
  requestAnimationFrame(scrollEdge);
}
const scroller = () => (matchMedia("(min-width: 1000px)").matches ? $("#list") : document.scrollingElement);
addEventListener("pointermove", (e) => {
  if (!drag || e.pointerId !== drag.pointer) return;
  drag.x = e.clientX; drag.y = e.clientY;
  const far = Math.hypot(drag.x - drag.x0, drag.y - drag.y0);
  if (!drag.on) {
    if (drag.touch) { if (far > 9) endDrag(); return; }
    if (far < 5) return;
    lift();
  }
  follow();
});
addEventListener("touchmove", (e) => { if (drag?.on && e.cancelable) e.preventDefault(); }, { passive: false });
addEventListener("pointerup", (e) => {
  if (!drag || e.pointerId !== drag.pointer) return;
  if (!drag.on) return endDrag();
  const { p, id } = drag, tier = p.closest(".row").dataset.tier;
  const before = p.nextElementSibling, after = p.previousElementSibling;
  const was = tierOf(state, id);
  endDrag();
  justDragged = true; setTimeout(() => { justDragged = false; }, 0);
  const next = tier
    ? place(state, id, tier, { before: before ? Number(before.dataset.id) : null, after: after ? Number(after.dataset.id) : null })
    : remove(state, id);
  if (JSON.stringify(next.tiers) === JSON.stringify(state.tiers)) return renderList();
  const name = byId.get(id).name;
  commit(next, tier ? `${name} is in ${tier}.` : `${name} has no tier.`);
  if (!current || tierOf(state, current.id)) current = nextUnranked(state, ofType(filter));
  render();
  if (was !== (tier || null)) toast(tier ? `${name} is in ${tier}` : `${name} is off the list`, true);
});
addEventListener("pointercancel", (e) => { if (drag && e.pointerId === drag.pointer) { const on = drag.on; endDrag(); if (on) renderList(); } });
function endDrag() {
  clearTimeout(drag.timer);
  drag.ghost?.remove();
  drag.p.classList.remove("lifted");
  document.body.classList.remove("dragging");
  for (const r of document.querySelectorAll(".row.over")) r.classList.remove("over");
  drag = null;
}
$("#rows").addEventListener("click", (e) => {
  const p = e.target.closest(".piece");
  if (p && !justDragged) openSheet(Number(p.dataset.id));
});
$("#rows").addEventListener("contextmenu", (e) => { if (e.target.closest(".piece")) e.preventDefault(); });

/* ---------- save and load a copy ---------- */
$("#save").onclick = async () => {
  const name = `top-drawer-${new Date().toISOString().slice(0, 10)}.json`;
  const file = new File([exportText(state, ITEMS)], name, { type: "application/json" });
  if (matchMedia("(pointer: coarse)").matches && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return; }
    catch (err) { if (err.name === "AbortError") return; }
  }
  const a = el("a", { href: URL.createObjectURL(file), download: name });
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  toast(`Saved as ${name}`);
};
$("#load").onclick = () => $("#file").click();
$("#file").onchange = async (e) => {
  const file = e.target.files[0];
  e.target.value = "";
  if (!file) return;
  let next;
  try { next = parse(await file.text(), ids); }
  catch { return toast("That file is not a Top Drawer copy. Pick the .json file you saved here."); }
  commit(next, "Loaded your copy.");
  current = nextUnranked(state, ofType(filter));
  render();
  toast(`Loaded ${countRanked(state, ITEMS)} ranked items`, true);
};

/* ---------- toast ---------- */
let toastTimer;
function toast(text, canUndo = false) {
  const t = $("#toast");
  t.replaceChildren(el("span", { textContent: text }), canUndo ? el("button", { type: "button", className: "plain", textContent: "Undo", onclick: undo }) : "");
  t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(hideToast, 5000);
}
function hideToast() { $("#toast").hidden = true; }

/* ---------- views ---------- */
function view(v) {
  document.body.dataset.view = v;
  for (const b of document.querySelectorAll("[data-go]")) b.setAttribute("aria-pressed", String(b.dataset.go === v));
  scrollTo(0, 0);
}
for (const b of document.querySelectorAll("[data-go]")) b.onclick = () => view(b.dataset.go);
function render() { renderTape(); renderTypes(); renderRank(); renderList(); }

$("#sizes").replaceWith(Object.assign(sizeLabels(rate), { id: "sizes" }));
$("#undo").onclick = undo;
$("#skip").onclick = skip;
$("#sheet").addEventListener("click", (e) => { if (e.target === e.currentTarget) e.currentTarget.close(); });
addEventListener("keydown", (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey || $("#sheet").open) return;
  const ranking = document.body.dataset.view === "rank" || matchMedia("(min-width: 1000px)").matches;
  if (!ranking) return;
  const k = e.key.toUpperCase();
  if (TIERS.includes(k) && !e.repeat) rate(k);
  else if (e.key === "ArrowRight") skip();
  else if (k === "Z") undo();
});
// Another tab with the same list changed it
addEventListener("storage", (e) => {
  if (e.key !== STORE_KEY || drag) return;
  state = read(); past.length = 0;
  if (!current || tierOf(state, current.id)) current = nextUnranked(state, ofType(filter));
  render();
});

view("rank");
render();
navigator.storage?.persist?.().catch(() => {});
if ("serviceWorker" in navigator && location.protocol === "https:") navigator.serviceWorker.register("sw.js").catch(() => {});

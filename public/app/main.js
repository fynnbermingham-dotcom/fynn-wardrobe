import { ITEMS, TYPES } from "../tiers/items.js";
import { TIERS, STORE_KEY, tierOf, place, remove, parse } from "../tiers/logic.js";
import * as S from "./store.js";
import * as W from "./wrapped.js";
import { poster } from "./poster.js";
import { OCCASIONS, SLOTS, slotOf, make, reasons } from "./outfit.js";
import { TAGS } from "./tags.js";
import { SEED, ADDED } from "./seed.js";

// Written the way a care label would say it.
const CARE = {
  S: "Wear until it falls apart", A: "Wear often", B: "Wear with pleasure", C: "Wear now and then",
  D: "Wear when the rest is in the wash", E: "Keep at the back", F: "Do not wear",
};
const $ = (s, el = document) => el.querySelector(s);
const ids = ITEMS.map((i) => i.id), byId = new Map(ITEMS.map((i) => [i.id, i]));
const calm = matchMedia("(prefers-reduced-motion: reduce)"), wide = matchMedia("(min-width: 900px)");
const main = $("#main"), sheet = $("#sheet");
const plural = (n, one, many = one + "s") => `${n} ${n === 1 ? one : many}`;
const fmt = (day, opt) => S.toDate(day).toLocaleDateString("en-GB", opt);
const longDay = (day) => fmt(day, { weekday: "long", day: "numeric", month: "long" });
const shortDay = (day) => fmt(day, { day: "numeric", month: "short", ...(day.slice(0, 4) === now.slice(0, 4) ? {} : { year: "numeric" }) });

function el(tag, props = {}, ...kids) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k === "data") Object.assign(n.dataset, v);
    else if (k === "style") for (const [p, x] of Object.entries(v)) n.style.setProperty(p, x);
    else if (k.startsWith("aria") || k === "role") n.setAttribute(k.replace("aria", "aria-").toLowerCase(), v);
    else n[k] = v;
  }
  n.append(...kids.flat().filter((k) => k !== null && k !== undefined && k !== false));
  return n;
}
const button = (text, onclick, className = "satin", props = {}) => el("button", { type: "button", className, onclick, ...props }, text);

/* ---------- memory ---------- */
let now = S.today(), day = now, tab = "today";
let log = S.emptyLog(), tiers, saveFailed = false;
const lost = new Set(), stuck = new Set(); // keys that could not be read, and those that could not be set aside either
const past = [];

function read() {
  try {
    const text = localStorage.getItem(S.LOG_KEY);
    log = text ? S.cleanLog(JSON.parse(text), ids) : S.emptyLog();
  } catch { setAside(S.LOG_KEY); log = S.emptyLog(); }
  try {
    const text = localStorage.getItem(STORE_KEY);
    const got = text ? parse(text, ids) : null;
    tiers = got && TIERS.some((t) => got.tiers[t].length) ? got : parse(JSON.stringify(SEED), ids);
  } catch { setAside(STORE_KEY); tiers = parse(JSON.stringify(SEED), ids); }
  ({ log, tiers } = S.arrive(log, tiers, ADDED));
}
/** Unreadable data is kept under another name rather than written over. */
function setAside(key) {
  try { const t = localStorage.getItem(key); if (t) { lost.add(key); localStorage.setItem(key + "-unreadable", t); } } catch { stuck.add(key); }
}
function write() {
  if (stuck.size) { saveFailed = true; return; } // never write over data we could not keep a copy of
  try {
    localStorage.setItem(S.LOG_KEY, JSON.stringify(log));
    localStorage.setItem(STORE_KEY, JSON.stringify(tiers));
    saveFailed = false;
  } catch { saveFailed = true; }
}
/** Read again before every change, so a second window can't be written over with old data. */
function change(fn) {
  hideToast(); // its Undo belongs to the change before this one
  if (!saveFailed) read();
  past.push({ log, tiers });
  if (past.length > 50) past.shift();
  const next = fn(log, tiers) ?? {};
  log = next.log ?? log; tiers = next.tiers ?? tiers;
  write();
}
function undo() {
  const was = past.pop();
  if (!was) return;
  ({ log, tiers } = was);
  write(); hideToast(); render();
}

/* ---------- shared pieces ---------- */
const tierData = (id) => ({ tier: tierOf(tiers, id) ?? "" });
const pic = (item, big, back) => el("img", { src: `tiers/img/${big ? "" : "s/"}${item.id}${back ? "b" : ""}.webp`, alt: "", draggable: false, loading: big ? "eager" : "lazy", width: item.w, height: item.h });
/** A garment on a scrap of its tier colour. */
function patch(item, { tag = "div", className = "", ...props } = {}, ...kids) {
  return el(tag, { ...(tag === "button" ? { type: "button" } : {}), className: `patch ${className}`, data: { ...tierData(item.id), id: item.id }, ...props }, pic(item), ...kids);
}
/** Wears as tally stitches, five to a bundle. */
function tally(n) {
  const box = el("span", { className: "tally", ariaHidden: "true" });
  for (let left = n; left > 0; left -= 5) {
    const k = Math.min(5, left), w = k === 5 ? 34 : k * 7 + 1;
    let path = "";
    for (let i = 0; i < Math.min(4, k); i++) path += `M${4 + i * 7} 2.5V21.5`;
    if (k === 5) path += "M1.5 18L31 6";
    const holder = el("span", {});
    holder.innerHTML = `<svg width="${w}" height="24" viewBox="0 0 ${w} 24"><path d="${path}"/></svg>`;
    box.append(holder.firstChild);
  }
  return box;
}
function sizeLabels(onPick, pressed) {
  return el("div", { className: "sizes", role: "group", ariaLabel: "Tier" }, TIERS.map((t) =>
    button(t, () => onPick(t), "", { data: { tier: t }, title: CARE[t], ariaLabel: `${t}: ${CARE[t]}`, ariaPressed: String(t === pressed) })));
}
const lastWorn = (days, id) => { const d = days?.at(-1); return !d ? (log.before[id] ? "Only worn before the app" : "Not worn yet") : d === now ? "Worn today" : d === S.shift(now, -1) ? "Worn yesterday" : `Last worn ${shortDay(d)}`; };
const euro = (cents, whole = false) => (cents / 100).toLocaleString("en-GB", { style: "currency", currency: "EUR", minimumFractionDigits: whole && cents % 100 === 0 ? 0 : 2, maximumFractionDigits: 2 });
const mine = () => ITEMS.filter((i) => !log.gone.includes(i.id));
/** A day as a strip of cloth: one band per item, in its tier colour. */
function cloth(items) {
  const cols = [...items].sort((a, b) => TIERS.indexOf(tierOf(tiers, a)) - TIERS.indexOf(tierOf(tiers, b))).map((id) => `var(--${tierOf(tiers, id) ?? "card"})`);
  return cols.map((c, i) => `linear-gradient(${c}, ${c}) 0 ${cols.length > 1 ? (i / (cols.length - 1)) * 100 : 0}% / 100% ${100 / cols.length + 0.5}% no-repeat`).join(", ");
}

/* ---------- today ---------- */
let order = null; // fixed while a day is open, so nothing jumps under your thumb
function railOrder() {
  const w = S.wears(log), recent = S.shift(now, -45);
  const use = (id) => (w.get(id) ?? []).filter((d) => d > recent).length;
  const rank = new Map(TIERS.flatMap((t) => tiers.tiers[t]).map((id, n) => [id, n]));
  return ITEMS.filter((i) => !log.gone.includes(i.id) || S.worn(log, day).includes(i.id)).sort((a, b) => use(b.id) - use(a.id) || (rank.get(a.id) ?? 99) - (rank.get(b.id) ?? 99)).map((i) => i.id);
}
function viewToday() {
  order ??= railOrder();
  const on = S.worn(log, day), days = S.loggedDays(log);
  const prev = days.filter((d) => d < day).at(-1);
  const box = el("section", { className: "today", ariaLabel: "What you wore" });

  const week = el("div", { className: "week", role: "group", ariaLabel: "Pick a day" });
  for (let n = 6; n >= 0; n--) week.append(dayButton(S.shift(now, -n), (d) => openDay(d)));

  const line = el("div", { className: "line", id: "line" });
  fillLine(line, on);

  const quick = el("div", { className: "quick" });
  if (prev) quick.append(quickAdd(`Same as ${prev === S.shift(now, -1) ? "yesterday" : fmt(prev, { weekday: "short", day: "numeric", month: "short" })}`, log.days[prev]));
  for (const o of log.outfits) if (o.some((id) => !log.gone.includes(id))) quick.append(quickAdd("Saved outfit", o));

  const rails = el("div", { className: "rails" }, TYPES.map((t) => {
    const row = order.map((id) => byId.get(id)).filter((i) => i.type === t.id);
    return row.length ? el("section", { className: "rail", ariaLabel: t.name }, el("h3", {}, t.name),
      el("div", { className: "rail-in" }, row.map((i) => patch(i, { tag: "button", className: "pick", title: i.name, ariaLabel: `${i.name}, ${i.note}`, ariaPressed: String(on.includes(i.id)), onclick: () => toggle(i.id) })))) : null;
  }));
  const news = wrapBanner();
  if (news) box.append(news);
  box.append(week, el("div", { className: "day-head" }, el("h2", { className: "day-name" }, day === now ? "Today" : longDay(day), day === now ? el("small", {}, longDay(day)) : null), el("div", { className: "head-links" }, button("Month", () => openMonth(day.slice(0, 7)), "plain"), button("Wrapped", openWraps, "plain"))), line);
  if (quick.children.length) box.append(quick);
  box.append(el("p", { className: "ask" }, `Tap what you ${day === now ? "have on" : "wore"}. Tap again to take it off.`), rails);
  return box;
}
function fillLine(line, on) {
  line.classList.toggle("bare", !on.length);
  if (!on.length) { line.replaceChildren(el("p", {}, day === now ? "Nothing on the line yet." : "Nothing logged for this day.")); return; }
  const w = S.wears(log), items = on.map((id) => byId.get(id)).sort((a, b) => SLOTS.indexOf(slotOf(a)) - SLOTS.indexOf(slotOf(b)));
  line.replaceChildren(...items.map((i) => {
    const n = w.get(i.id).filter((d) => d <= day).length;
    return patch(i, { tag: "button", className: "pegged", title: i.name, ariaLabel: `${i.name}, wear number ${n}. Open`, onclick: () => openItem(i.id) },
      el("b", { className: "nth" }, n === 1 ? "First!" : String(n)));
  }));
}
function toggle(id) {
  const has = S.worn(log, day).includes(id);
  change((l) => ({ log: has ? S.drop(l, day, id) : S.add(l, day, [id]) }));
  // Only the changed bits are drawn again: the rails keep their scroll position.
  const b = $(`.pick[data-id="${id}"]`);
  b.setAttribute("aria-pressed", String(!has));
  fillLine($("#line"), S.worn(log, day));
  if (!has && !calm.matches) $(`.pegged[data-id="${id}"]`).classList.add("drop-in");
  const old = $(`.week [data-day="${day}"]`);
  if (old) old.replaceWith(dayButton(day, (d) => openDay(d)));
  renderNotes();
  const n = S.wears(log).get(id)?.length ?? 0;
  toast(has ? `${byId.get(id).name} is off` : n === 1 ? `${byId.get(id).name}: first wear counted` : `${byId.get(id).name}: ${n} wears`, true);
}
function wearAll(list, on = day) {
  const fresh = list.filter((id) => !log.gone.includes(id) && !S.worn(log, on).includes(id));
  if (!fresh.length) return toast("Those are already counted for this day");
  change((l) => ({ log: S.add(l, on, fresh) }));
  render();
  toast(`${plural(fresh.length, "item")} counted for ${on === now ? "today" : shortDay(on)}`, true);
}
const quickAdd = (label, list) => el("button", { type: "button", className: "quick-add", onclick: () => wearAll(list), ariaLabel: `${label}: ${list.map((id) => byId.get(id).name).join(", ")}` },
  el("span", {}, label), el("span", { className: "minis" }, list.filter((id) => !log.gone.includes(id)).slice(0, 6).map((id) => patch(byId.get(id), { className: "mini" }))));
function dayButton(d, go) {
  const on = S.worn(log, d), later = d > now;
  return el("button", { type: "button", className: "day", disabled: later, data: { day: d }, ariaPressed: String(d === day), ariaLabel: `${longDay(d)}, ${on.length ? plural(on.length, "item") : "nothing logged"}`, onclick: () => go(d) },
    el("span", { className: "wd", ariaHidden: "true" }, fmt(d, { weekday: "short" }).slice(0, 2)),
    el("span", { className: `scrap ${on.length ? "" : "bare"}`, style: on.length ? { background: cloth(on) } : {} }, el("b", {}, String(S.toDate(d).getDate()))));
}
function openDay(d) { day = d; order = null; if (sheet.open) sheet.close(); go("today"); }
function openMonth(month) {
  const [y, m] = month.split("-").map(Number), first = `${month}-01`, lead = (S.toDate(first).getDay() + 6) % 7, count = new Date(y, m, 0).getDate();
  const keys = Array.from({ length: count }, (_, i) => S.shift(first, i));
  const n = keys.filter((d) => log.days[d]).length;
  const other = (by) => S.dateKey(new Date(y, m - 1 + by, 1)).slice(0, 7);
  sheet.className = "month";
  sheet.replaceChildren(
    el("h2", { id: "sheet-name" }, S.toDate(first).toLocaleDateString("en-GB", { month: "long", year: "numeric" })),
    el("p", {}, n ? `${plural(n, "day")} logged. Each band is an item, in its tier colour.` : "No days logged this month."),
    el("div", { className: "quilt", style: { "--lead": lead + 1 } }, keys.map((d) => dayButton(d, openDay))),
    el("div", { className: "sheet-end" }, button("Earlier", () => openMonth(other(-1)), "plain"), month < now.slice(0, 7) ? button("Later", () => openMonth(other(1)), "plain") : null, button("Close", () => sheet.close(), "plain")));
  show();
}

/* ---------- wrapped ---------- */
function wrapBanner() {
  const [p, ...more] = W.unseen(log, now);
  return p ? el("aside", { className: "wrap-new", ariaLabel: "New Wrapped" }, el("p", {}, el("b", {}, p.name), more.length ? ` Your Wrapped is ready, and ${more.length} more after this one.` : " Your Wrapped is ready."), button("Open it", () => openWrap(p))) : null;
}
function openWraps() {
  const done = W.ready(log, now), fresh = new Set(W.unseen(log, now).map((p) => p.id));
  const date = (d) => fmt(d, { day: "numeric", month: "long", year: "numeric" });
  sheet.className = "wraps";
  sheet.replaceChildren(el("h2", { id: "sheet-name" }, "Worn In Wrapped"),
    done.length ? el("div", { className: "wrap-list" }, done.map((p) => button("", () => openWrap(p), "wrap-row", { ariaLabel: `${p.name}, ${plural(p.days, "day")} logged` }))) : el("p", {}, "None yet. The first one opens when a period below is over and has enough logged days."),
    el("h3", {}, "Still running"),
    el("ul", { className: "wrap-soon" }, W.running(log, now).map((p) => el("li", {}, el("b", {}, p.name), el("span", {}, `Opens ${date(p.opens)}. ${p.days < p.need ? `${p.days} of the ${p.need} days it needs.` : `${plural(p.days, "day")} logged.`}`)))),
    el("div", { className: "sheet-end" }, el("span"), button("Close", () => sheet.close(), "plain")));
  sheet.querySelectorAll(".wrap-row").forEach((b, i) => b.append(el("b", {}, done[i].name), el("span", {}, fresh.has(done[i].id) ? "New" : `${plural(done[i].days, "day")} logged`)));
  show();
  sheet.scrollTop = 0;
}
const times = (n) => (n === 1 ? "once" : n === 2 ? "twice" : `${n} times`);
let posterUrl = null;
function openWrap(p) {
  const opened = log.wraps ?? []; // missing for a moment when a phone still has the store.js from before Wrapped
  if (!opened.includes(p.id)) change((l) => ({ log: { ...l, wraps: [...opened, p.id] } }));
  const d = W.sum(log, tiers, ITEMS, TAGS, p), first = d.top[0], suits = ["month", "season"].includes(p.kind) ? " that suit this time of year" : "";
  const head = (text, sub) => [el("h2", {}, text), sub ? el("p", { className: "wrap-sub" }, sub) : null];
  const row = (x, extra, props = {}) => el("li", props, patch(x.item), el("span", {}, extra ? el("small", {}, extra) : null, el("b", {}, x.item.name)), el("strong", { ariaLabel: plural(x.n, "wear") }, String(x.n)));
  const grid = (list) => el("div", { className: `wrap-grid g${list.length}` }, list.map((i) => patch(i, {}, el("span", { className: "lay-name" }, i.name))));
  const hero = (item, ...text) => el("div", { className: "wrap-hero", data: tierData(item.id) }, el("div", { className: "tag-pic" }, pic(item, true)), text);
  const screens = [
    () => el("div", { className: "wrap-cover" }, el("p", { className: "brand" }, "Worn In Wrapped"), el("h2", {}, p.name), el("p", { className: "wrap-sub" }, "What you really wore.")),
    () => el("div", { className: "wrap-days" }, el("h2", {}, el("b", {}, String(d.days.length)), ` of ${d.all} days logged`), el("p", { className: "wrap-sub" }, `${plural(d.different, "different item")}, ${plural(d.wears, "wear")} in total.`),
      el("div", { className: "wrap-quilt", ariaHidden: "true", style: { "--n": Math.max(4, Math.ceil(Math.sqrt(d.days.length * (d.days.length > 40 ? 1.4 : 0.8)))) } }, d.days.map((x) => el("i", { style: { background: cloth(log.days[x]) } }))), el("p", { className: "wrap-foot" }, "Every patch is a day. Every band is an item, in its tier colour.")),
    () => hero(first.item, el("p", {}, "Your most worn item"), el("h2", {}, first.item.name), el("p", { className: "wrap-big" }, `Worn ${times(first.n)}`)),
    () => el("div", {}, head(d.top.length < 5 ? "Your most worn" : "Your top 5"), el("ol", { className: "wrap-rows top-five" }, d.top.map((x, i) => row(x, `Number ${i + 1}`, i ? {} : { className: "one" })))),
    () => el("div", {}, head("The winner of every type"), el("ul", { className: `wrap-rows types-won ${d.winners.length > 6 ? "many" : ""}` }, TYPES.map((t) => [t, d.winners.find((x) => x.item.type === t.id)]).filter(([, x]) => x).map(([t, x]) => row(x, t.name)))),
    () => (d.outfit ? el("div", {}, head(d.outfit.pair ? "Your favourite pair" : "The outfit you kept repeating", d.outfit.pair ? `You never wore the same outfit twice, but these two went together ${times(d.outfit.n)}.` : `You wore it ${times(d.outfit.n)}. Coats, hats and scarves don't count.`), grid(d.outfit.items.slice(0, 6)))
      : el("div", { className: "wrap-days" }, head("No outfit came back", "Not even two pieces were worn together twice."))),
    () => (d.unworn.length ? el("div", {}, head(`${plural(d.unworn.length, "favourite")} never worn`, `Out of the ${d.loved} S and A items${suits}.${d.unworn.length > 6 ? " These six rank highest." : ""}`), grid(d.unworn.slice(0, 6)))
      : el("div", { className: "wrap-days" }, head("You wore every favourite", `None of your ${d.loved} S and A items${suits} stayed on the hanger.`))),
    () => (d.value ? hero(d.value.item, el("p", {}, "Your best cost per wear"), el("h2", {}, d.value.item.name), el("p", { className: "wrap-big" }, euro(d.value.each)), el("p", {}, `${euro(d.value.paid, true)} over ${plural(d.value.total, "wear")}${d.value.before ? ", with your guess from before the app" : ""}`))
      : el("div", { className: "wrap-days" }, head("Your best cost per wear", "None of the things you wore has a price yet. Add what you paid and this fills in."), button("Add prices", () => { sheet.close(); go("clothes"); openPrices(); }))),
    () => {
      const frame = el("div", { className: "wrap-poster" }, el("p", {}, "Making your picture\u2026")), send = button("Share picture", null, "satin main-act", { disabled: true }), save = button("Save picture", null, "satin", { disabled: true });
      // drawn before the tap, because a phone only shares straight after one
      poster(p.name, d.top, tiers).then((blob) => {
        const name = `worn-in-wrapped-${p.id}.png`, file = new File([blob], name, { type: "image/png" }), can = navigator.canShare?.({ files: [file] });
        URL.revokeObjectURL(posterUrl); posterUrl = URL.createObjectURL(blob);
        frame.replaceChildren(el("img", { src: posterUrl, alt: `${p.name}, most worn: ${d.top.map((x) => `${x.item.name}, ${x.n}`).join("; ")}` }));
        send.onclick = () => navigator.share({ files: [file] }).catch((e) => { if (e.name !== "AbortError") send.replaceChildren("Sharing did not work"); });
        save.onclick = () => el("a", { href: posterUrl, download: name }).click();
        send.disabled = save.disabled = false; send.hidden = !can;
      }).catch(() => frame.replaceChildren(el("p", {}, "The picture could not be made. Check your connection and open this Wrapped again.")));
      return el("div", { className: "wrap-share" }, head("Your top 5 to share"), frame, el("div", { className: "acts" }, send, save));
    },
  ];
  let at = 0;
  const bar = el("div", { className: "wrap-bar", ariaHidden: "true" }, screens.map(() => el("i"))), stage = el("div", { className: "wrap-stage", ariaLive: "polite" });
  const back = button("Back", () => step(-1), "plain"), on = button("Next", () => step(1), "plain");
  const step = (by) => {
    if (at + by < 0) return;
    if (at + by >= screens.length) return sheet.close();
    at += by;
    [...bar.children].forEach((x, i) => x.classList.toggle("on", i <= at));
    back.style.visibility = at ? "" : "hidden"; on.textContent = at === screens.length - 1 ? "Done" : "Next";
    stage.replaceChildren(screens[at]());
    stage.scrollTop = 0;
  };
  stage.onclick = (e) => { // a tap on the left goes back, anywhere else goes on; the picture stays put so it can be held to save
    if (e.target.closest("button, .wrap-poster")) return;
    const box = stage.getBoundingClientRect(), left = e.clientX < box.left + box.width * 0.33;
    if (left || at < screens.length - 1) step(left ? -1 : 1);
  };
  const keys = (e) => { const by = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (by && (by < 0 || at < screens.length - 1)) { e.preventDefault(); step(by); } };
  sheet.className = "wrap";
  const page = el("div", { className: "wrap-page", id: "wrap-page", onkeydown: keys }, el("div", { className: "wrap-top" }, el("span", { id: "sheet-name" }, `${p.name} Wrapped`), button("Close", () => sheet.close(), "plain")), bar, stage, el("div", { className: "wrap-nav" }, back, on));
  sheet.replaceChildren(page);
  step(0);
  show();
  on.focus();
}

/* ---------- clothes ---------- */
const SORTS = [["most", "Most worn"], ["least", "Least worn"], ["cheap", "Cheapest per wear"], ["dear", "Priciest per wear"], ["ago", "Longest ago"], ["tier", "By tier"]];
let sort = "most", type = "all";
function viewClothes() {
  const w = S.wears(log), days = S.loggedDays(log), all = mine();
  const n = (i) => w.get(i.id)?.length ?? 0, last = (i) => w.get(i.id)?.at(-1) ?? "";
  const rank = new Map(TIERS.flatMap((t) => tiers.tiers[t]).map((id, x) => [id, x])), r = (i) => rank.get(i.id) ?? 99;
  const by = { most: (a, b) => n(b) - n(a) || r(a) - r(b), least: (a, b) => n(a) - n(b) || r(a) - r(b), ago: (a, b) => last(a).localeCompare(last(b)) || r(a) - r(b), tier: (a, b) => r(a) - r(b), cheap: S.byCost(log, false, w), dear: S.byCost(log, true, w) };
  const byPrice = sort === "cheap" || sort === "dear", priced = all.filter((i) => i.id in log.paid).length;
  const show = all.filter((i) => type === "all" || i.type === type).sort(by[sort]);
  const touched = all.filter((i) => n(i)).length;
  const box = el("section", { className: "clothes", ariaLabel: "All clothes" },
    el("h2", { className: "big-line" }, el("b", {}, String(touched)), ` of ${all.length} worn`, el("small", {}, days.length ? `since ${shortDay(days[0])}, over ${plural(days.length, "logged day")}` : "Your counts start with the first day you log.")),
    el("div", { className: "price-bar" }, el("p", {}, priced ? `${priced} of ${all.length} have a price` : "Add what you paid to see what each wear costs."), button(priced ? "Edit prices" : "Add prices", openPrices, "satin")),
    el("div", { className: "sorts", role: "group", ariaLabel: "Sort" }, SORTS.map(([id, name]) => button(name, () => { sort = id; render(); }, "", { ariaPressed: String(sort === id) }))),
    el("div", { className: "types", role: "group", ariaLabel: "Type of clothing" }, [{ id: "all", name: "Everything" }, ...TYPES].map((t) => button(t.name, () => { type = t.id; render(); }, "", { ariaPressed: String(type === t.id), data: { type: t.id } }))),
    el("div", { className: "stock" }, show.map((i) => { const c = S.cost(log, i.id, w), per = c.paid === null ? "" : c.each === null ? `${euro(c.paid, true)}, no wears yet` : `${euro(c.each)} per wear`; return el("button", { type: "button", className: "entry", data: { id: i.id }, onclick: () => openItem(i.id), ariaLabel: `${i.name}, tier ${tierOf(tiers, i.id) ?? "none"}, ${plural(n(i), "wear")}. ${lastWorn(w.get(i.id), i.id)}${per ? `. ${per}` : ""}` },
      patch(i), el("span", { className: "entry-text" }, el("b", {}, i.name), n(i) ? tally(n(i)) : null, el("small", {}, lastWorn(w.get(i.id), i.id)), byPrice ? (c.paid === null ? null : el("small", {}, c.total ? `${euro(c.paid, true)} over ${plural(c.total, "wear")}` : "Full price until the first wear")) : per ? el("small", {}, per) : null),
      byPrice ? el("span", { className: "count each" }, c.paid === null ? "No price" : euro(c.each ?? c.paid)) : el("span", { className: "count" }, String(n(i)))); })),
    log.gone.length ? el("details", { className: "gone" }, el("summary", {}, `No longer mine (${log.gone.length})`), el("div", { className: "stock" }, log.gone.map((id) => byId.get(id)).map((i) => el("div", { className: "entry" }, patch(i), el("span", { className: "entry-text" }, el("b", {}, i.name), el("small", {}, plural(n(i), "wear"))), button("Put back", () => { change((l) => ({ log: { ...l, gone: l.gone.filter((x) => x !== i.id) } })); order = null; render(); toast(`${i.name} is back`, true); }, "plain"))))) : null,
    el("div", { className: "copy" }, el("h3", {}, "Backup"),
      el("p", {}, `Your wears, prices and tiers are saved on this phone only. ${log.backup ? `Last backup: ${shortDay(log.backup.day)}.` : "You have no backup yet."}`),
      button("Save or load a backup", openBackup)));
  return box;
}

/* ---------- what it cost ---------- */
let flush = () => {}; // saves what is still being typed when the sheet closes or the app goes to the background
/** The two boxes for one item. They save when you leave them; `after` runs when something changed. */
function costBoxes(item, after = () => {}) {
  const c = S.cost(log, item.id), err = el("p", { className: "cost-err", id: `err-${item.id}`, role: "alert" });
  const box = (label, value, mode, hint) => el("input", { type: "text", inputMode: mode, value, placeholder: hint, autocomplete: "off", enterKeyHint: "next", ariaLabel: `${label}, ${item.name}`, ariaDescribedby: err.id });
  const paid = box("Price paid in euros", c.paid === null ? "" : (c.paid / 100).toFixed(c.paid % 100 ? 2 : 0), "decimal", "\u2013");
  const before = box("Wears before the app", c.before || "", "numeric", "0");
  let seen = paid.value + "|" + before.value; // only what was typed here is saved, never an old value over a newer one
  const save = () => {
    const text = paid.value + "|" + before.value;
    if (text === seen) return;
    seen = text;
    const p = S.parsePrice(paid.value), b = S.parseBefore(before.value), was = S.cost(log, item.id);
    paid.setAttribute("aria-invalid", String(Number.isNaN(p))); before.setAttribute("aria-invalid", String(Number.isNaN(b)));
    err.textContent = Number.isNaN(p) ? "Type a price like 89.95" : Number.isNaN(b) ? "Type a whole number, like 40" : "";
    const p2 = Number.isNaN(p) ? was.paid : p, b2 = Number.isNaN(b) ? was.before : b;
    if (p2 === was.paid && b2 === was.before) return;
    change((l) => ({ log: S.setCost(l, item.id, p2, b2) }));
    after();
  };
  paid.onchange = before.onchange = save;
  const node = el("div", { className: "cost-boxes" }, el("label", {}, el("span", {}, "Paid \u20ac"), paid), el("label", {}, el("span", {}, "Worn before"), before), err);
  return { node, save };
}
function openPrices() {
  const all = mine(), had = new Set(Object.keys(log.paid).map(Number)), saves = [];
  const count = el("p", { role: "status" });
  const tell = () => { count.textContent = `${all.filter((i) => i.id in log.paid).length} of ${all.length} filled in`; };
  const line = (i) => { const c = costBoxes(i, tell); saves.push(c.save); return el("div", { className: "price-row", data: { id: i.id } }, patch(i), el("div", {}, el("b", {}, i.name), c.node)); };
  const part = (name, list) => (list.length ? [el("h3", {}, name), ...list.map(line)] : []);
  const list = el("div", { className: "price-list" },
    TYPES.flatMap((t) => part(t.name, all.filter((i) => i.type === t.id && !had.has(i.id)))), part("Already filled in", all.filter((i) => had.has(i.id))));
  // Enter goes to the next box, so the whole list can be typed in one go.
  list.onkeydown = (e) => { if (e.key !== "Enter" || e.target.tagName !== "INPUT") return; e.preventDefault(); const boxes = [...list.querySelectorAll("input")]; (boxes[boxes.indexOf(e.target) + 1] ?? $(".price-top button", sheet)).focus(); };
  tell();
  sheet.className = "prices";
  sheet.replaceChildren(
    el("div", { className: "price-top" }, el("div", {}, el("h2", { id: "sheet-name" }, "What did you pay?"), count), button("Done", () => sheet.close())),
    el("p", { className: "price-help" }, "Skip what you don't know. \"Worn before\" is a rough guess of the wears before you started logging. It only counts for the cost per wear."), list);
  flush = () => saves.forEach((s) => s());
  show();
  sheet.scrollTop = 0;
}

/* ---------- item sheet ---------- */
function openItem(id) {
  const item = byId.get(id);
  let back = false;
  const draw = () => {
    flush();
    const days = S.wears(log).get(id) ?? [], t = tierOf(tiers, id), onDay = S.worn(log, day).includes(id);
    const img = pic(item, true, back);
    img.alt = `${item.name}. ${item.note}.`;
    const per = el("p", { role: "status" }), tellCost = () => {
      const c = S.cost(log, id);
      per.replaceChildren(...(c.paid === null ? ["Add the price to see what each wear costs."] : c.each === null ? [el("b", {}, euro(c.paid, true)), " not worn yet"]
        : [el("b", {}, euro(c.each)), ` per wear, ${euro(c.paid, true)} over ${plural(c.total, "wear")}`]));
    };
    const boxes = costBoxes(item, () => { tellCost(); render(); });
    tellCost(); flush = boxes.save;
    sheet.className = "item";
    sheet.replaceChildren(
      el("article", { className: "tag", data: tierData(id) }, el("span", { className: "hole", ariaHidden: "true" }), el("div", { className: "tag-pic" }, img),
        el("div", { className: "tag-text" }, el("h2", { id: "sheet-name" }, item.name), el("p", {}, item.note)),
        item.alt ? button("Turn over", () => { back = !back; draw(); $(".flip", sheet).focus(); }, "flip") : null),
      el("div", { className: "wears" }, el("p", {}, el("b", {}, plural(days.length, "wear")), ` ${lastWorn(days, id)}`), days.length ? tally(days.length) : null,
        days.length > 1 ? el("details", {}, el("summary", {}, "All dates"), el("p", {}, [...days].reverse().map(shortDay).join(", "))) : null),
      sizeLabels((to) => { if (to !== t) { change((_, x) => ({ tiers: place(x, id, to) })); render(); } draw(); $(`.sizes [data-tier="${to}"]`, sheet).focus(); }, t),
      el("p", { className: "care-line" }, t ? CARE[t] : "Not ranked yet"),
      el("div", { className: "wears cost" }, per, boxes.node),
      el("div", { className: "sheet-end" },
        log.gone.includes(id) ? el("span", {}, "No longer yours") : button("Not mine any more", () => { sheet.close(); change((l) => ({ log: { ...l, gone: [...new Set([...l.gone, id])] } })); order = null; render(); toast(`${item.name} is out of your wardrobe. Its wears are kept.`, true); }, "plain"),
        button(`${onDay ? "Not worn" : "Wore it"} ${day === now ? "today" : shortDay(day)}`, () => { change((l) => ({ log: onDay ? S.drop(l, day, id) : S.add(l, day, [id]) })); render(); draw(); $(".sheet-end .satin", sheet).focus(); }),
        button("Close", () => sheet.close(), "plain")));
  };
  draw();
  show();
}

/* ---------- tiers ---------- */
function viewTiers() {
  const w = S.wears(log), days = S.loggedDays(log);
  const rows = [...TIERS, ""].map((t) => {
    const got = (t ? tiers.tiers[t] : ids.filter((id) => !tierOf(tiers, id))).filter((id) => !log.gone.includes(id));
    if (!t && !got.length) return null;
    const sum = got.reduce((s, id) => s + (w.get(id)?.length ?? 0), 0);
    return el("section", { className: `row ${t ? "" : "loose"}`, data: { tier: t }, ariaLabel: t ? `Tier ${t}` : "Not ranked" }, t ? el("h2", { className: "row-size" }, el("span", {}, t)) : null,
      el("div", { className: "row-body" }, el("p", { className: "care" }, t ? CARE[t] : "Not ranked yet", days.length && got.length ? el("span", {}, `${plural(sum, "wear")}`) : null),
        el("div", { className: "pieces" }, got.map((id) => { const i = byId.get(id), n = w.get(id)?.length ?? 0;
          return el("button", { type: "button", className: "piece", data: { id }, title: i.name, ariaLabel: `${i.name}, ${t ? "tier " + t : "not ranked"}, ${plural(n, "wear")}` }, pic(i), n ? el("b", { className: "nth" }, String(n)) : null); }))));
  });
  return el("section", { className: "tiers", ariaLabel: "Tiers" }, verdict(), el("p", { className: "ask" }, "Hold and drag to move something. Tap it to open it."), el("div", { id: "rows" }, rows));
}
function verdict() {
  const d = S.disagreements(log, tiers, ITEMS, TAGS, now);
  if (!d.ready) return el("aside", { className: "verdict" }, el("h2", {}, "Do you wear what you love?"),
    el("p", {}, `After ${S.NEED_DAYS} logged days this season, this label compares your tiers with what you really put on. ${d.have ? `${d.have} so far.` : ""}`),
    el("div", { className: "pips", ariaHidden: "true" }, Array.from({ length: S.NEED_DAYS }, (_, i) => el("i", { className: i < d.have ? "on" : "" }))));
  const card = (i, text, up) => el("div", { className: "claim" }, patch(i, { tag: "button", onclick: () => openItem(i.id), ariaLabel: `Open ${i.name}` }), el("p", {}, el("b", {}, i.name), text),
    up ? button(`Move to ${up}`, () => { change((_, x) => ({ tiers: place(x, i.id, up) })); render(); toast(`${i.name} is in ${up}`, true); }, "satin") : null);
  const up = (i) => TIERS[TIERS.indexOf(tierOf(tiers, i.id)) - 1];
  return el("aside", { className: "verdict" }, el("h2", {}, "Do you wear what you love?"),
    d.loved.length ? el("p", {}, `${plural(d.loved.length, "S or A item")} stayed on the hanger in all ${d.have} days you logged this season.`) : el("p", {}, `Yes. Everything in S and A that suits this season was worn in the ${d.have} days you logged.`),
    d.loved.slice(0, 3).map((i) => card(i, `Tier ${tierOf(tiers, i.id)}, not worn yet this season`)),
    d.workhorses.length ? el("p", {}, "And these work harder than their tier says:") : null,
    d.workhorses.slice(0, 3).map((i) => card(i, `Tier ${tierOf(tiers, i.id)}, but worn ${d.count(i.id)} times this season`, up(i))));
}

/* ---------- drag between tiers ---------- */
let drag = null, justDragged = false;
main.addEventListener("pointerdown", (e) => {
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
  follow(); scrollEdge();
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
  const m = 110, v = drag.y < m ? drag.y - m : drag.y > innerHeight - m ? drag.y - innerHeight + m : 0;
  if (v) { document.scrollingElement.scrollTop += v / 6; follow(); }
  requestAnimationFrame(scrollEdge);
}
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
  if (Math.hypot(drag.x - drag.x0, drag.y - drag.y0) < 9) { // held, not moved: that was a slow tap
    const { id } = drag;
    endDrag(); justDragged = true; setTimeout(() => { justDragged = false; }, 0);
    render(); return openItem(id);
  }
  const { p, id } = drag, to = p.closest(".row").dataset.tier, was = tierOf(tiers, id);
  const before = p.nextElementSibling, after = p.previousElementSibling;
  endDrag();
  justDragged = true; setTimeout(() => { justDragged = false; }, 0);
  change((_, x) => ({ tiers: to ? place(x, id, to, { before: before ? Number(before.dataset.id) : null, after: after ? Number(after.dataset.id) : null }) : remove(x, id) }));
  render();
  if (was !== (to || null)) toast(to ? `${byId.get(id).name} is in ${to}` : `${byId.get(id).name} has no tier`, true);
});
addEventListener("pointercancel", (e) => { if (drag && e.pointerId === drag.pointer) { const on = drag.on; endDrag(); if (on) render(); } });
function endDrag() {
  clearTimeout(drag.timer);
  drag.ghost?.remove();
  drag.p.classList.remove("lifted");
  document.body.classList.remove("dragging");
  for (const r of document.querySelectorAll(".row.over")) r.classList.remove("over");
  drag = null;
}
main.addEventListener("click", (e) => { const p = e.target.closest(".piece"); if (p && !justDragged) openItem(Number(p.dataset.id)); });
main.addEventListener("contextmenu", (e) => { if (e.target.closest(".piece, .pick")) e.preventDefault(); });

/* ---------- outfits ---------- */
let temp = 12, occasion = "casual", look = null, kept = new Set();
const ctx = () => ({ items: ITEMS, tags: TAGS, tiers, log, temp, occasion });
function next(fresh = false) {
  if (fresh) kept = new Set();
  look = make(ctx(), { keep: [...kept].map((id) => byId.get(id)), not: look?.items.map((i) => i.id) ?? [] });
}
function viewOutfits() {
  if (!look || look.items.some((i) => log.gone.includes(i.id))) next(true);
  const items = look.items, list = items.map((i) => i.id), saved = log.outfits.some((o) => S.sameSet(o, list));
  const out = el("output", { id: "temp-out" }, `${temp}°`);
  const slide = el("input", { type: "range", min: -10, max: 35, step: 1, value: temp, id: "temp", ariaLabel: "Feels like, in degrees",
    oninput: (e) => { temp = Number(e.target.value); out.textContent = `${temp}°`; }, onchange: () => { next(true); render(); $("#temp").focus(); } });
  const lay = items.map((i) => patch(i, { tag: "button", className: `lay lay-${slotOf(i)}`, ariaPressed: String(kept.has(i.id)), ariaLabel: `${i.name}. Keep this one`, title: i.name,
    onclick: () => { kept.has(i.id) ? kept.delete(i.id) : kept.add(i.id); render(); $(`.lay[data-id="${i.id}"]`)?.focus({ preventScroll: true }); } }, el("span", { className: "lay-name" }, i.name)));
  return el("section", { className: "outfits", ariaLabel: "Outfit maker" },
    el("div", { className: "ask-box" }, el("label", { htmlFor: "temp" }, "Feels like ", out), slide,
      el("div", { className: "sorts", role: "group", ariaLabel: "Occasion" }, OCCASIONS.map(([id, name]) => button(name, () => { occasion = id; next(true); render(); }, "", { ariaPressed: String(occasion === id) })))),
    el("div", { className: `flat n${items.length}` }, lay),
    el("div", { className: "why" }, el("p", {}, reasons(items, ctx(), look.bent).join(" ")), el("p", { className: "hint" }, kept.size ? `${plural(kept.size, "piece")} pinned. "Another one" changes the rest.` : "Tap a piece to pin it, then change the rest.")),
    el("div", { className: "acts" }, button("I'm wearing this", () => { day = now; wearAll(list, now); }, "satin main-act"), button("Another one", () => { next(); render(); }), button(saved ? "Saved" : "Save outfit", () => { change((l) => ({ log: S.saveOutfit(l, list) })); render(); toast("Outfit saved. You can log it from Today in one tap.", true); }, "satin", { disabled: saved })),
    log.outfits.length ? el("div", { className: "saved" }, el("h3", {}, "Saved outfits"), log.outfits.map((o) => el("div", { className: "saved-row" }, el("div", { className: "minis" }, o.map((id) => patch(byId.get(id), { className: "mini", title: byId.get(id).name }))),
      el("div", {}, button("Wore it today", () => { day = now; wearAll(o, now); }, "plain"), button("Remove", () => { change((l) => ({ log: S.dropOutfit(l, o) })); render(); toast("Outfit removed", true); }, "plain"))))) : null);
}

/* ---------- backup ---------- */
const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
/** Messages go in the sheet while it is open, because it covers the toast. */
function tell(text) { const at = sheet.open && $(".backup-says", sheet); if (at) at.textContent = text; else toast(text); }
const nPrices = (l) => Object.keys(l.paid).length;
const copyText = () => S.backupText(S.markBackup(log, now), tiers);
function openBackup() {
  sheet.className = "backup";
  const paste = el("textarea", { rows: 3, ariaLabel: "Paste a copied backup", placeholder: "Paste a copied backup here", autocomplete: "off", spellcheck: false });
  sheet.replaceChildren(
    el("h2", { id: "sheet-name" }, "Backup"),
    el("p", {}, `On this device: ${plural(S.loggedDays(log).length, "logged day")}, ${plural(nPrices(log), "price")} and your tiers. ${log.backup ? `Last backup: ${shortDay(log.backup.day)}.` : "No backup yet."}`),
    button("Save a backup", backup, "satin main-act"),
    ...(ios ? [el("p", { className: "hint" }, "Choose Save to Files in the menu that opens.")] : []),
    el("p", { className: "backup-says", role: "status" }),
    el("div", { className: "acts" }, button("Load a backup", () => $("#file").click()), button("Copy as text", copyBackup)),
    el("details", {}, el("summary", {}, "Load from copied text"), paste, button("Load this text", () => loadText(paste.value))),
    el("div", { className: "sheet-end" }, el("span", {}), button("Close", () => sheet.close(), "plain")));
  show();
}
async function copyBackup() {
  const text = copyText();
  try { await navigator.clipboard.writeText(text); tell("Copied. Paste it into Notes to keep it."); } catch { tell("Copying did not work here. Use Save a backup."); }
}
async function backup() {
  const text = copyText(), base = `worn-in-${now}`;
  const done = (says) => { change((l) => ({ log: S.markBackup(l, now) })); past.length = 0; render(); if (sheet.open && sheet.className === "backup") openBackup(); tell(says); };
  if (matchMedia("(pointer: coarse)").matches && navigator.canShare) {
    // Not every phone shares .json files; plain text always goes through.
    for (const [ext, mime] of [["json", "application/json"], ["txt", "text/plain"]]) {
      const file = new File([text], `${base}.${ext}`, { type: mime });
      if (!navigator.canShare({ files: [file] })) continue;
      try { await navigator.share({ files: [file] }); return done("Backup saved"); } catch (err) { if (err.name === "AbortError") return tell("Not saved: the menu was closed."); }
    }
  }
  // A download link in an iPhone home-screen app can open a page with no way back (WebKit bug 236943).
  if (ios) { if (!sheet.open) openBackup(); return tell("The save menu did not open. Use Copy as text and paste it into Notes."); }
  const a = el("a", { href: URL.createObjectURL(new Blob([text], { type: "application/json" })), download: `${base}.json` });
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  done(`Saved as ${base}.json`);
}
$("#file").onchange = async (e) => {
  const file = e.target.files[0];
  e.target.value = "";
  if (file) loadText(await file.text());
};
function loadText(text) {
  let copyLog, copyTiers;
  try {
    const raw = JSON.parse(text);
    if (raw?.app === "worn-in") copyLog = S.cleanLog(raw.log, ids);
    copyTiers = parse(JSON.stringify(raw.app === "worn-in" ? raw.tiers : raw), ids);
  } catch { return tell("That is not a Worn In backup or a Top Drawer copy"); }
  if (TIERS.some((t) => copyTiers.tiers[t].length)) copyTiers = S.arrive(copyLog ?? S.emptyLog(), copyTiers, ADDED).tiers; // an older copy does not know the newer items
  const days = copyLog ? S.loggedDays(copyLog) : [], extra = days.filter((d) => !log.days[d]).length;
  const nTiers = TIERS.reduce((s, t) => s + copyTiers.tiers[t].length, 0);
  const nPaid = Object.keys(copyLog?.paid ?? {}).length;
  sheet.className = "ask-load";
  const load = (withTiers) => { sheet.close(); change((l) => ({ log: copyLog ? S.mergeLog(l, copyLog) : l, tiers: withTiers ? copyTiers : tiers })); lost.clear(); order = null; look = null; render(); toast("Backup loaded", true); };
  sheet.replaceChildren(el("h2", { id: "sheet-name" }, "Load this copy?"),
    copyLog ? el("p", {}, `It has ${plural(days.length, "logged day")}${days.length ? `, up to ${shortDay(days.at(-1))}` : ""}. ${extra ? `${plural(extra, "day")} missing on this phone will be added.` : "This phone already has all of them."} Days you logged here stay as they are.${nPaid ? ` It also has ${plural(nPaid, "price")}; only the ones missing here are added.` : ""}`) : el("p", {}, `This is a Top Drawer ranking with ${nTiers} items. It has no wears in it.`),
    el("div", { className: "acts" }, nTiers ? button(copyLog ? "Add days and use its tiers" : "Use these tiers", () => load(true)) : null, copyLog ? button("Add days, keep my tiers", () => load(false)) : null, button("Cancel", () => sheet.close(), "plain")));
  show();
}

$("#backup")?.addEventListener("click", openBackup); // just after an update the page itself can still be the old one

/* ---------- notes at the top ---------- */
const iosTab = /iPhone|iPad|iPod/.test(navigator.userAgent) && !navigator.standalone && !matchMedia("(display-mode: standalone)").matches;
function renderNotes() {
  const note = saveFailed ? el("p", {}, "This browser is not saving your changes. Save a backup from Clothes before you close it.")
    : lost.size ? el("p", {}, `Your saved ${lost.has(S.LOG_KEY) ? "wears" : "tiers"} could not be read, so ${lost.has(S.LOG_KEY) ? "the counts start at zero" : "this shows your ranking of 29 December"}. Load a backup from Clothes if you have one.`)
    : iosTab ? el("p", {}, el("b", {}, "Add this to your home screen first. "), "Tap Share, then Add to Home Screen, and log from there. The icon and Safari each keep their own counts.")
    : S.backupDue(log) ? el("p", {}, "Your counts and prices are only on this phone. ", button("Save a backup", backup, "plain")) : null;
  $("#notes").replaceChildren(...(note ? [note] : []));
}

/* ---------- toast, tabs, start ---------- */
let toastTimer;
function toast(text, canUndo = false) {
  const t = $("#toast");
  t.replaceChildren(el("span", {}, text), canUndo ? button("Undo", undo, "plain") : "");
  t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(hideToast, 5000);
}
function hideToast() { $("#toast").hidden = true; }
const VIEWS = { today: viewToday, clothes: viewClothes, tiers: viewTiers, outfits: viewOutfits };
function render() {
  const a = document.activeElement, focus = a?.tagName === "BUTTON" && main.contains(a) ? buttonKey(a) : null;
  const scroll = scrollY, sides = [...document.querySelectorAll(".rail-in, .sorts, .types, .quick")].map((n) => n.scrollLeft);
  renderNotes();
  document.body.dataset.tab = tab;
  main.replaceChildren(VIEWS[tab]());
  for (const b of document.querySelectorAll("[data-go]")) b.dataset.go === tab ? b.setAttribute("aria-current", "page") : b.removeAttribute("aria-current");
  document.querySelectorAll(".rail-in, .sorts, .types, .quick").forEach((n, i) => { n.scrollLeft = sides[i] ?? 0; });
  scrollTo(0, scroll);
  if (focus) refocus(focus);
}
/** Drawing again replaces the buttons, so the keyboard focus is put back on the same one. */
const buttonKey = (b) => (b.dataset.id ? `${b.classList[0]} ${b.dataset.id}` : b.dataset.day ?? b.textContent);
const refocus = (key) => [...main.querySelectorAll("button")].find((b) => buttonKey(b) === key)?.focus({ preventScroll: true });
let opener = null;
function show() {
  if (sheet.open) return;
  const a = document.activeElement;
  opener = a?.tagName === "BUTTON" && main.contains(a) ? buttonKey(a) : null;
  sheet.showModal();
}
sheet.addEventListener("close", () => {
  const again = ["prices", "wrap"].includes(sheet.className);
  flush(); flush = () => {};
  if (again) render();
  if (opener && !main.contains(document.activeElement)) refocus(opener); });
function go(to) { tab = to; order = null; hideToast(); main.replaceChildren(); render(); scrollTo(0, 0); }
for (const b of document.querySelectorAll("[data-go]")) b.onclick = () => { if (b.dataset.go === "today") day = now; go(b.dataset.go); };
sheet.addEventListener("click", (e) => { if (e.target === sheet) sheet.close(); });
// Left open overnight, or changed in another window
function wake() {
  const fresh = S.today();
  if (fresh !== now) { if (sheet.open) sheet.close(); if (day === now) day = fresh; now = fresh; order = null; }
  if (!drag && !sheet.open) { if (!saveFailed) read(); render(); }
}
document.addEventListener("visibilitychange", () => { if (document.hidden) flush(); else wake(); });
addEventListener("storage", (e) => { if ([S.LOG_KEY, STORE_KEY].includes(e.key)) { past.length = 0; hideToast(); wake(); } });
setInterval(() => { if (S.today() !== now && !drag) wake(); }, 15000);

read(); render();
navigator.storage?.persist?.().catch(() => {});
if ("serviceWorker" in navigator && location.protocol === "https:") navigator.serviceWorker.register("sw.js").catch(() => {});

// The picture to share: the top 5 on one tall image. It never shows prices.
import { tierOf } from "../tiers/logic.js";

const W = 1080, H = 1920, PAD = 60;
const css = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
const load = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });

export async function poster(name, top, tiers) {
  const [pics] = await Promise.all([
    Promise.all(top.map((x) => load(`tiers/img/${x.item.id}.webp`))),
    document.fonts.load('900 40px "Anybody"'), document.fonts.load('700 40px "Barlow Semi"'),
  ]);
  const cv = document.createElement("canvas"); cv.width = W; cv.height = H;
  const c = cv.getContext("2d");
  const label = (px) => { c.font = `900 ${px}px Anybody, "Arial Black", sans-serif`; }, body = (px) => { c.font = `700 ${px}px "Barlow Semi", "Arial Narrow", sans-serif`; };
  /** Text that shrinks until it fits, and after that is cut short. */
  const fit = (text, x, y, max, px, set, least = px * 0.55) => {
    set(px);
    while (c.measureText(text).width > max && px > least) set(px -= 1);
    while (c.measureText(text).width > max) text = text.replace(/.…?$/, "…");
    c.fillText(text, x, y);
  };
  const ink = css("--ink"), thread = css("--thread");
  c.fillStyle = css("--lining"); c.fillRect(0, 0, W, H);
  c.strokeStyle = "rgb(0 0 0 / .17)"; c.lineWidth = 5; c.beginPath();
  for (let x = -H; x < W; x += 19) { c.moveTo(x, H); c.lineTo(x + H, 0); }
  c.stroke();

  // the neck label
  label(38);
  const brand = "Worn In Wrapped", bw = c.measureText(brand).width + 96;
  c.fillStyle = css("--satin"); c.fillRect(PAD, 64, bw, 92);
  c.strokeStyle = css("--S"); c.lineWidth = 5; c.setLineDash([12, 8]); c.beginPath();
  for (const x of [PAD + 18, PAD + bw - 18]) { c.moveTo(x, 76); c.lineTo(x, 146); }
  c.stroke(); c.setLineDash([]);
  c.fillStyle = thread; c.fillText(brand, PAD + 48, 124);
  fit(name, PAD, 268, W - 2 * PAD, 104, label);

  const card = (x, i, bx, by, w, h) => {
    c.fillStyle = css(`--${tierOf(tiers, x.item.id) ?? "card"}`); c.fillRect(bx, by, w, h);
    const big = i === 0, foot = big ? 128 : 116, m = big ? 34 : 20, img = pics[i];
    const s = Math.min((w - 2 * m) / img.naturalWidth, (h - foot - 2 * m) / img.naturalHeight), iw = img.naturalWidth * s, ih = img.naturalHeight * s;
    c.drawImage(img, bx + (w - iw) / 2, by + m + (h - foot - 2 * m - ih) / 2, iw, ih);
    c.fillStyle = css("--satin"); c.fillRect(bx, by, big ? 132 : 78, big ? 132 : 78);
    c.fillStyle = thread; c.textAlign = "center"; label(big ? 84 : 46); c.fillText(String(i + 1), bx + (big ? 66 : 39), by + (big ? 96 : 55)); c.textAlign = "left";
    c.fillStyle = ink;
    fit(x.item.name, bx + m, by + h - (big ? 76 : 66), w - 2 * m, big ? 54 : 36, label);
    body(big ? 42 : 34); c.fillText(`Worn ${x.n} ${x.n === 1 ? "time" : "times"}`, bx + m, by + h - 24);
  };
  const rest = top.length - 1, y0 = 320, gap = 14, w2 = (W - 2 * PAD - gap) / 2, rows = Math.ceil(rest / 2), h2 = 390;
  const h1 = H - y0 - PAD - rows * (h2 + gap);
  card(top[0], 0, PAD, y0, W - 2 * PAD, h1);
  for (let i = 1; i <= rest; i++) {
    const alone = i === rest && rest % 2 === 1; // a last one without a neighbour takes the whole width
    card(top[i], i, PAD + (alone ? 0 : ((i - 1) % 2) * (w2 + gap)), y0 + h1 + gap + Math.floor((i - 1) / 2) * (h2 + gap), alone ? W - 2 * PAD : w2, h2);
  }
  return new Promise((ok, no) => cv.toBlob((b) => (b ? ok(b) : no(new Error("No picture"))), "image/png"));
}

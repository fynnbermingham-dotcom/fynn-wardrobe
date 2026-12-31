# Worn In: rate my clothes, count the wears

A phone-first web app for one wardrobe of 102 photographed items. Live at https://fynnbermingham-dotcom.github.io/fynn-wardrobe/. Plain HTML, CSS and JavaScript: no build tools, packages, accounts or API keys. `public/` is the site.

- **Today:** tap what you have on; every item gets one wear for that day. Fix past days from the week strip or the month, repeat an earlier day or a saved outfit in one tap.
- **Wrapped:** after every month, season, half year and year, tap-through screens with the days logged, top 5, winner per type, most repeated outfit, S and A items never worn, best cost per wear, and a top 5 picture to share. Winter is December to February. It needs 7 logged days for a month, 14 for a season, 30 for a half year or year.
- **Clothes:** everything you own with its wears as tally stitches, sorted by most, least or longest ago. Add what you paid to see and sort by cost per wear. "Backup" at the top of every page saves or loads a copy.
- **Tiers:** the S to F ranking, by drag and drop. After 14 logged days in a season it points out where the tiers and the wears disagree.
- **Outfits:** feels-like temperature and occasion in, an outfit from your own clothes out. Pin pieces and change the rest.

## Run it

```bash
npm run dev    # http://localhost:5173
npm test       # sums, dates, backup, outfit rules
npm run build  # copies public/ to dist/ (what GitHub Pages deploys on a push to main)
```

## Files

| File | What it holds |
|---|---|
| `public/app/main.js`, `style.css` | the page |
| `public/app/store.js` | the wear log and every sum on top of it |
| `public/app/wrapped.js`, `poster.js` | Wrapped: the periods and their sums, and the picture to share |
| `public/app/outfit.js`, `tags.js` | outfit rules and the tags per item (warmth, dressiness, colour, pattern) |
| `public/app/seed.js` | the ranking of 29 Dec 2026, used only when a device has none |
| `public/tiers/` | Top Drawer, the first ranking page, plus the item list, tier rules, photos and fonts both pages use |

## Data

Everything stays in the browser's `localStorage`:

- `fynn-wear-v1`: `{ v, days: { "YYYY-MM-DD": [itemId, …] }, outfits: [[itemId, …]], gone: [itemId], placed: [itemId], wraps: [periodId], paid: { itemId: cents }, before: { itemId: wears }, backup }`. `before` is a guess of the wears before the app and only counts for the cost per wear. `wraps` are the Wrappeds already opened. Counts are always worked out from `days`. Dates are local, and until 04:00 the day before still counts as today.
- `fynn-tiers-v1`: `{ v, tiers: { S: [itemId, …], … }, updated }`, shared with Top Drawer in the same browser.

An iPhone home-screen app and Safari do not share storage, so the app asks to be installed first. Loading a backup adds missing days and prices and never changes one already logged on the phone.

## Adding an item

Put a transparent cut-out in `public/tiers/img/<number>.webp` (800 px) and `img/s/<number>.webp` (small), then add a line to `public/tiers/items.js` and one to `public/app/tags.js`, give it a first tier under `ADDED` in `public/app/seed.js`, and update the item count in the tests. Never reuse a number: the wear log refers to it.

The earlier Fynn app (React, photo capture and tagging) is in the git history before version 2.0.0, with the on-device models it used.

# Fynn: digital wardrobe

A mobile-first PWA (iPhone and desktop) for managing a personal wardrobe: photograph clothes, let a vision model (Claude or Gemini) or the on-device tagger code every attribute, filter the closet, shuffle outfits slot-machine style with locks, and get scored outfit suggestions with a "Why this works" explanation.

React 18 + TypeScript + Tailwind CSS 4, built with Vite. No backend: all data lives on the device in IndexedDB, with JSON export and import.

## Run it

```bash
npm install
npm run dev          # http://localhost:5173 (add --host to open it on your phone over Wi-Fi)
npm run build        # production PWA in dist/ (deploy anywhere static: Netlify, Vercel, GitHub Pages, Cloudflare Pages)
npm run build:single # one self-contained HTML file in dist-single/
npm test             # outfit-engine and tagging sanity checks
```

To install on iPhone: deploy `dist/` to any HTTPS host, open it in Safari, tap Share, then "Add to Home Screen". It runs full screen and works offline (service worker in `public/sw.js`). The live camera ("Rapid capture") also needs HTTPS.

## Top Drawer (clothes ranking)

A second, separate page in `public/tiers/`, served at `/tiers/`: 97 photographed items to rank from S to F, per type or all together. Plain HTML, CSS and JavaScript, no build step. Rankings are kept in `localStorage` under `fynn-tiers-v1` (`{ v, tiers: { S: [itemId], … }, updated }`, best first), so the main app can read them. "Save a copy" exports the same data as JSON with item names. Item data is in `items.js`, the ranking rules in `logic.js` (tested by `scripts/tiers-test.ts`).

## Vision AI (Claude or Gemini)

Open **AI & data** (gear icon) and pick a provider:

| Provider | Key | Default model | Notes |
|---|---|---|---|
| Claude | Anthropic API key from the Claude Console | `claude-opus-5-5` (Sonnet 5.5 and Haiku 5.5 selectable) | Uses structured outputs (`output_config.format` with a JSON schema) so the reply always matches the schema; server-side refusal fallback enabled |
| Gemini | Google AI Studio key | `gemini-3-flash-preview` (any model; "Test connection" loads your list) | Uses `responseJsonSchema`, retries without it for older models |
| On-device | none | | k-means color extraction, hex naming, color temperature and tiers, stripe and plaid band detection, shape heuristics from the garment's silhouette, filename keywords |

Both providers receive the downscaled photo and must return strict JSON matching `ANALYSIS_SCHEMA` in `src/lib/vision.ts` (category, subcategory, dominant and accent hex codes, fit, neckline, sleeve, cut, pattern, seasons, formality 1–5, warmth, waterproof, tags). `analysisToDraft()` validates and clamps every field before it becomes a `GarmentItem`, and any failure (offline, bad key, rate limit) falls back to on-device tagging with a visible note.

Keys are stored only in the browser's localStorage and sent directly to the provider. That is fine for a personal app; for a public deployment, put a small proxy in front so keys aren't in the browser.

## On-device AI (no API key)

Fynn now works well without any key. Everything below runs in the browser; photos never leave the phone.

| Feature | How | Size / licence |
|---|---|---|
| Cut-out | MediaPipe Interactive Segmenter v2 ("MagicTouch") from one auto tap on the garment; **Fix cutout** lets you tap to keep or remove parts | `public/ml/interactive_segmentation.task`, 30.5 MB, Apache-2.0 |
| Garment type, sleeves, prints | **Marqo-FashionSigLIP** zero-shot: the photo is compared with text labels (`scripts/fashion/labels.json`: polo, t-shirt, hoodie, sweater, shirt... 30 types, plus sleeve, neckline and pattern). Label embeddings are computed at build time, so phones only load the image encoder. Runs with ONNX Runtime Web (WASM). Top 3 types and nearby colours are shown as one-tap fixes | `public/ml/fashion/vision.onnx` (4-bit, 55 MB) + `labels.json`, Apache-2.0 |
| Category fallback | MediaPipe Image Classifier, EfficientNet-Lite0 int8 (ImageNet), used only if the fashion model can't load. Classes mapped in `src/lib/imagenet-map.json` (ImageNet has no polo or hoodie) | `public/ml/efficientnet_lite0_int8.tflite`, 5.4 MB, Apache-2.0 |
| Runtime | `@mediapipe/tasks-vision` WASM, served from the app's own origin and cached by the service worker | `public/ml/wasm/`, 14.8 MB |
| Colors | k-means in OKLab, shade-merging so folds and shadows don't become extra colors, light white-balance against a neutral backdrop, OKLab color naming | code only |
| Stripes / checks | autocorrelation of the luminance profile down and across the garment | code only |
| Camera coach | live sharpness (Laplacian variance), exposure and steadiness checks ~5×/s, green/yellow/red guide, optional auto-capture when steady, torch toggle where supported, blur/dark warnings on uploaded photos | code only |

Models load lazily (about 120 MB once, then offline). Turn them off in **AI & data** for slow connections; the quick heuristics remain. 

**Updating the fashion model.** `.github/workflows/fashion-model.yml` downloads the model from Hugging Face, computes the label embeddings with the official tokenizer, checks the ONNX outputs against the reference open_clip model, picks the smallest quantised encoder that still matches, runs a zero-shot check on Wikimedia Commons photos (compared with the ImageNet classifier) and commits the files plus `scripts/fashion/report.md`. It runs when `scripts/fashion/labels.json` or `build.py` change. Sample photos for local tests are in `scripts/fashion/samples/` (credits in `credits.json`).

If the model files aren't served (for example in the claude.ai preview, which can't host `.task`/`.tflite` files), the app falls back within a second.

To refresh the models:

```bash
curl -o public/ml/interactive_segmentation.task https://storage.googleapis.com/mediapipe-models/interactive_segmenter_v2/magic_touch/int8/1/interactive_segmentation.task
curl -o public/ml/efficientnet_lite0_int8.tflite https://storage.googleapis.com/mediapipe-models/image_classifier/efficientnet_lite0/int8/latest/efficientnet_lite0.tflite
cp node_modules/@mediapipe/tasks-vision/wasm/vision_wasm_internal.{js,wasm} public/ml/wasm/
```

## Where things are

```
src/types.ts                 GarmentItem, ColorCode, ShapeProfile, PatternType, OutfitCombination schemas
src/lib/image.ts             cut-out (segmenter, flood-fill fallback), framing, white balance, palette, stripe periodicity
src/lib/ml.ts                on-device MediaPipe models (lazy load, tap segmentation, classifier)
src/lib/quality.ts           sharpness / exposure / motion checks for the camera coach
src/lib/color.ts             color naming (50+ fashion colors), families, temperature, lightness/saturation tiers
src/lib/vision.ts            Claude + Gemini calls, JSON schema, heuristic fallback, normalisation
src/lib/outfitEngine.ts      scoring rules (color harmony, pattern balance, proportion, formality, occasion/weather, season) and generator
src/lib/db.ts                IndexedDB key-value store with fallbacks
src/store.tsx                app state, persistence, wear logging, export/import
src/data/sampleWardrobe.ts   43 preloaded sample items, 3 looks, a month of wear history
src/screens/                 Closet, AddItem, ItemDetail, Studio, Looks (lookbook + calendar), Insights, AISetup
src/components/GarmentArt.tsx  vector flat-lay illustrations used for items without a photo
```

## How outfit scoring works

Smart optimize samples ~700 combinations from available items (laundry, repair and stored items are excluded; off-season pieces too when "Season-aware" is on), keeps any locked slots, scores each from 0–100 and picks among the top few so repeated taps give variety. The score weights:

- **Color harmony (30%)**: neutral base plus one statement color scores highest, then monochromatic with tonal depth, complementary and analogous pairs; three or more statement colors and warm/cool clashes are penalised.
- **Pattern balance (18%)**: one bold pattern (plaid, floral, graphic, houndstooth, animal, camo, polka dot) anchored by solids is ideal; two loud patterns are penalised; mixed textures (knit, denim, leather, linen) earn a bonus.
- **Silhouette (17%)**: oversized or relaxed tops with slim/straight bottoms, cropped tops with high-waisted or wide-leg bottoms, fitted tops with wide bottoms; volume on volume is penalised.
- **Formality coherence (12%)** and **occasion/weather fit (17%)**: Casual, Work/School, Night out, Sporty, Rainy/Cold each have a formality target and preferences; Rainy/Cold requires a warm or waterproof outer layer.
- **Freshness (6%)**: nudges toward favorites and less-worn pieces.

The positive rules that fired become the "Why this works" notes; the negative ones show as warnings.

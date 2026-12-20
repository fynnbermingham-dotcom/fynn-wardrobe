"""
Build-time prep for the on-device fashion model (runs in GitHub Actions, which can reach
huggingface.co).

1. Downloads Marqo-FashionSigLIP (Apache-2.0) ONNX files.
2. Computes the text embeddings for every label in labels.json with the ONNX text model,
   so phones never download the 100+ MB text half.
3. Checks the ONNX outputs (tokenizer, preprocessing, output choice) against the official
   open_clip model, and picks the smallest quantised vision model that still matches fp32.
4. Runs a small zero-shot check on Wikimedia Commons category photos.

Writes public/ml/fashion/{vision.onnx,labels.json} and scripts/fashion/report.md.
A failure is written into the report too (the workflow commits it either way).
"""
import base64, io, json, os, sys, time, traceback, urllib.parse, urllib.request
from pathlib import Path

import numpy as np

REPO = "Marqo/marqo-fashionSigLIP"
ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "public" / "ml" / "fashion"
HERE = Path(__file__).resolve().parent
REPORT: list[str] = ["# FashionSigLIP build report", "", f"Built {time.strftime('%Y-%m-%d %H:%M UTC', time.gmtime())}", ""]
SIZE, MEAN, STD = 224, [0.5, 0.5, 0.5], [0.5, 0.5, 0.5]
SAMPLES = HERE / "samples"
CREDITS: list = []
UA = "fynn-wardrobe-build/1.0 (GitHub Actions; model eval)"


def log(*a):
    s = " ".join(str(x) for x in a)
    print(s, flush=True)
    REPORT.append(s)


def norm(x):
    x = np.asarray(x, dtype=np.float32)
    return x / np.linalg.norm(x, axis=-1, keepdims=True)


def preprocess(img):
    """Mirror of the app's browser preprocessing: squash to 224x224, (x/255-0.5)/0.5, NCHW."""
    from PIL import Image
    im = img.convert("RGB").resize((SIZE, SIZE), Image.BILINEAR)
    a = np.asarray(im, dtype=np.float32) / 255.0
    a = (a - np.array(MEAN, np.float32)) / np.array(STD, np.float32)
    return a.transpose(2, 0, 1)[None]


def main():
    from huggingface_hub import hf_hub_download, list_repo_files
    import onnxruntime as ort

    files = list_repo_files(REPO)
    log("## Repo files", "", "```", *files, "```", "")
    dl = lambda f: hf_hub_download(REPO, f)

    # ---- configs
    for f in ["config.json", "preprocessor_config.json", "tokenizer_config.json", "open_clip_config.json"]:
        if f in files:
            txt = Path(dl(f)).read_text()
            log(f"### {f}", "", "```json", txt[:2500], "```", "")

    # ---- official model (tokenizer + reference embeddings)
    import torch, open_clip
    from PIL import Image
    model, _, ocpre = open_clip.create_model_and_transforms("hf-hub:" + REPO)
    octok = open_clip.get_tokenizer("hf-hub:" + REPO)
    model.eval()
    log(f"open_clip preprocess: {ocpre}")
    log(f"open_clip logit_scale={float(model.logit_scale.exp()):.3f} logit_bias={float(getattr(model, 'logit_bias', torch.tensor(0.0))):.3f}")
    log(f"open_clip token ids: {octok(['a photo of a polo shirt'])[0][:16].tolist()}")

    # ---- text model (fp32 if present, for exact label vectors)
    onnx_files = [f for f in files if f.startswith("onnx/") and f.endswith(".onnx")]
    text_name = next((f for f in ["onnx/text_model.onnx", "onnx/text_model_fp16.onnx", "onnx/text_model_quantized.onnx"] if f in files), None)
    if text_name is None:
        raise RuntimeError("no text model found in " + ", ".join(onnx_files))
    tsess = ort.InferenceSession(dl(text_name), providers=["CPUExecutionProvider"])
    log(f"Text model: {text_name}; inputs {[ (i.name, i.shape, i.type) for i in tsess.get_inputs()]}; outputs {[ (o.name, o.shape) for o in tsess.get_outputs()]}")

    def run_text(texts, out_name=None):
        ids = octok(texts).numpy().astype(np.int64)  # exact same tokenisation as the official model
        feeds = {}
        for i in tsess.get_inputs():
            if "input_ids" in i.name:
                feeds[i.name] = ids
            elif "attention" in i.name:
                feeds[i.name] = np.ones_like(ids)  # SigLIP's text tower is trained without a padding mask
        outs = tsess.run(None, feeds)
        named = {o.name: v for o, v in zip(tsess.get_outputs(), outs)}
        return named if out_name is None else named[out_name]

    # ---- vision models
    vision_fp32 = next((f for f in ["onnx/vision_model.onnx"] if f in files), None)
    cands = [f for f in ["onnx/vision_model_q4.onnx", "onnx/vision_model_bnb4.onnx", "onnx/vision_model_quantized.onnx",
                         "onnx/vision_model_int8.onnx", "onnx/vision_model_uint8.onnx"] if f in files]
    log(f"Vision fp32: {vision_fp32}; candidates: {cands}")
    if not vision_fp32:
        raise RuntimeError("no fp32 vision model")
    vref = ort.InferenceSession(dl(vision_fp32), providers=["CPUExecutionProvider"])
    log(f"Vision inputs {[ (i.name, i.shape, i.type) for i in vref.get_inputs()]}; outputs {[ (o.name, o.shape) for o in vref.get_outputs()]}")
    vin = vref.get_inputs()[0].name

    def run_vision(sess, x):
        outs = sess.run(None, {vin: x})
        return {o.name: v for o, v in zip(sess.get_outputs(), outs)}

    probe_texts = ["a photo of a polo shirt", "a hoodie", "a t-shirt", "denim jeans"]
    with torch.no_grad():
        ref_t = norm(model.encode_text(octok(probe_texts)).numpy())
    t_named = run_text(probe_texts)
    best_t, best_cos = None, -1
    for k, v in t_named.items():
        if v.ndim == 2 and v.shape[1] == ref_t.shape[1]:
            c = float(np.mean(np.sum(norm(v) * ref_t, axis=1)))
            log(f"text output {k}: mean cosine vs open_clip = {c:.4f}")
            if c > best_cos:
                best_t, best_cos = k, c
    if best_cos < 0.98:
        raise RuntimeError(f"ONNX text embeddings don't match open_clip (best {best_t} {best_cos:.4f})")

    # ---- eval images from Wikimedia Commons
    labels = json.loads((HERE / "labels.json").read_text())
    imgs = []
    for cat, truth in labels["eval"].items():
        q = urllib.parse.urlencode({"action": "query", "generator": "categorymembers", "gcmtitle": f"Category:{cat}",
                                    "gcmtype": "file", "gcmlimit": "14", "prop": "imageinfo", "iiprop": "url|mime|extmetadata",
                                    "iiurlwidth": "448", "format": "json"})
        try:
            req = urllib.request.Request("https://commons.wikimedia.org/w/api.php?" + q, headers={"User-Agent": UA})
            pages = json.load(urllib.request.urlopen(req, timeout=30)).get("query", {}).get("pages", {})
        except Exception as e:
            log(f"commons {cat}: {e}")
            continue
        n = 0
        for p in pages.values():
            ii = (p.get("imageinfo") or [{}])[0]
            if ii.get("mime") not in ("image/jpeg", "image/png") or not ii.get("thumburl"):
                continue
            try:
                req = urllib.request.Request(ii["thumburl"], headers={"User-Agent": UA})
                im = Image.open(io.BytesIO(urllib.request.urlopen(req, timeout=30).read())).convert("RGB")
                imgs.append((cat, truth, p.get("title", ""), im))
                n += 1
                if n <= 3:  # keep a few as local test photos for the app (not deployed)
                    meta_ = ii.get("extmetadata", {})
                    fn = f"{cat.lower()}_{n}.jpg"
                    SAMPLES.mkdir(parents=True, exist_ok=True)
                    im.save(SAMPLES / fn, quality=88)
                    CREDITS.append({"file": fn, "truth": truth, "title": p.get("title"),
                                    "page": ii.get("descriptionurl"),
                                    "license": (meta_.get("LicenseShortName") or {}).get("value"),
                                    "artist": (meta_.get("Artist") or {}).get("value")})
            except Exception as e:
                log(f"skip {p.get('title')}: {e}")
            if n >= 10:
                break
    log(f"Eval images: {len(imgs)}")
    SAMPLES.mkdir(parents=True, exist_ok=True)
    (SAMPLES / "credits.json").write_text(json.dumps(CREDITS, indent=1))

    # vision output choice: compare against open_clip encode_image on the official preprocessing
    probe = imgs[:6]
    with torch.no_grad():
        ref_v = norm(model.encode_image(torch.stack([ocpre(im) for *_, im in probe])).numpy())
    v_named = {}
    for i, (*_, im) in enumerate(probe):
        for k, v in run_vision(vref, preprocess(im)).items():
            v_named.setdefault(k, []).append(v[0] if v.ndim == 2 else None)
    best_v, best_vcos = None, -1
    for k, arr in v_named.items():
        if any(a is None for a in arr) or arr[0].shape[0] != ref_v.shape[1]:
            continue
        c = float(np.mean(np.sum(norm(np.stack(arr)) * ref_v, axis=1)))
        log(f"vision output {k}: mean cosine vs open_clip (our preprocessing vs theirs) = {c:.4f}")
        if c > best_vcos:
            best_v, best_vcos = k, c
    if best_vcos < 0.95:
        raise RuntimeError(f"ONNX vision embeddings don't match open_clip (best {best_v} {best_vcos:.4f})")

    # ---- choose the smallest quantised vision model that matches fp32
    ref_emb = norm(np.stack([run_vision(vref, preprocess(im))[best_v][0] for *_, im in imgs]))
    chosen, chosen_size, chosen_sess = vision_fp32, os.path.getsize(dl(vision_fp32)), vref
    for f in cands:
        try:
            s = ort.InferenceSession(dl(f), providers=["CPUExecutionProvider"])
            e = norm(np.stack([run_vision(s, preprocess(im))[best_v][0] for *_, im in imgs]))
            c = np.sum(e * ref_emb, axis=1)
            size = os.path.getsize(dl(f))
            log(f"{f}: {size/1e6:.1f} MB, cosine vs fp32 mean {c.mean():.4f} min {c.min():.4f}")
            if c.mean() >= 0.97 and c.min() >= 0.93 and size < chosen_size:
                chosen, chosen_size, chosen_sess = f, size, s
        except Exception as ex:
            log(f"{f}: failed ({ex})")
    log(f"**Chosen vision model: {chosen} ({chosen_size/1e6:.1f} MB)**")

    # ---- label embeddings
    out_groups = {}
    for g, classes in labels["groups"].items():
        rows = []
        for key, prompts in classes.items():
            texts = [t.format(p) for p in prompts for t in labels["templates"]]
            e = norm(run_text(texts, best_t)).mean(axis=0)
            e = norm(e)
            rows.append({"key": key, "emb": base64.b64encode(e.astype("<f4").tobytes()).decode()})
        out_groups[g] = rows
    OUT.mkdir(parents=True, exist_ok=True)
    meta = {
        "model": REPO, "license": "Apache-2.0", "source_file": chosen, "dim": int(ref_t.shape[1]),
        "input": vin, "output": best_v, "size": SIZE, "mean": MEAN, "std": STD,
        "logit_scale": float(model.logit_scale.exp()),
        "logit_bias": float(getattr(model, "logit_bias", torch.tensor(0.0))),
        "groups": out_groups,
    }
    (OUT / "labels.json").write_text(json.dumps(meta))
    import shutil
    shutil.copyfile(dl(chosen), OUT / "vision.onnx")
    log(f"Wrote {OUT/'labels.json'} ({(OUT/'labels.json').stat().st_size/1e3:.0f} kB) and vision.onnx")

    # ---- zero-shot eval with the chosen model (same scoring as the app: softmax over type classes)
    type_keys = [r["key"] for r in out_groups["type"]]
    T = np.stack([np.frombuffer(base64.b64decode(r["emb"]), "<f4") for r in out_groups["type"]])
    scale = meta["logit_scale"]
    correct = top3 = 0
    per = {}
    lines = ["", "## Zero-shot check on Wikimedia Commons category photos", "",
             "(Category photos are noisy: some show people, logos or several garments.)", "",
             "| category | file | truth | top-3 |", "|---|---|---|---|"]
    for cat, truth, title, im in imgs:
        e = norm(run_vision(chosen_sess, preprocess(im))[best_v][0])
        logits = scale * (T @ e)
        p = np.exp(logits - logits.max()); p /= p.sum()
        order = np.argsort(-p)[:3]
        t3 = [type_keys[i] for i in order]
        ok = t3[0] == truth
        correct += ok; top3 += truth in t3
        per.setdefault(cat, [0, 0]); per[cat][0] += ok; per[cat][1] += 1
        lines.append(f"| {cat} | {title[5:60]} | {truth} | " + ", ".join(f"{type_keys[i]} {p[i]:.2f}" for i in order) + " |")
    # ---- same photos through the app's current classifier (EfficientNet-Lite0 + imagenet-map.json)
    try:
        import mediapipe as mp
        from mediapipe.tasks.python import vision as mpv, BaseOptions
        imap = json.loads((ROOT / "src" / "lib" / "imagenet-map.json").read_text())["map"]
        clf = mpv.ImageClassifier.create_from_options(mpv.ImageClassifierOptions(
            base_options=BaseOptions(model_asset_path=str(ROOT / "public" / "ml" / "efficientnet_lite0_int8.tflite")),
            max_results=12, score_threshold=0.005))
        old_ok = old_answered = 0
        for cat, truth, title, im in imgs:
            r = clf.classify(mp.Image(image_format=mp.ImageFormat.SRGB, data=np.asarray(im)))
            acc = {}
            for c in r.classifications[0].categories:
                m = imap.get(c.category_name) or imap.get(c.category_name.lower())
                if m:
                    acc[m[0] + "/" + m[1]] = acc.get(m[0] + "/" + m[1], 0) + c.score * m[2]
            best = max(acc.items(), key=lambda kv: kv[1]) if acc else None
            if best and best[1] >= 0.12:
                old_answered += 1
                old_ok += best[0] == truth
        log(f"Current ImageNet classifier on the same photos: correct {old_ok}/{len(imgs)}, "
            f"confident answer on {old_answered}/{len(imgs)} (otherwise the app falls back to shape guesses)")
    except Exception as e:
        log(f"ImageNet comparison skipped: {e}")

    if imgs:
        log(f"FashionSigLIP top-1 {correct}/{len(imgs)} = {correct/len(imgs):.2%}; top-3 {top3}/{len(imgs)} = {top3/len(imgs):.2%}")
        log("Per category: " + "; ".join(f"{k} {v[0]}/{v[1]}" for k, v in per.items()))
    REPORT.extend(lines)


if __name__ == "__main__":
    ok = True
    try:
        main()
    except Exception:
        ok = False
        REPORT.extend(["", "## FAILED", "", "```", traceback.format_exc(), "```"])
        print(traceback.format_exc(), file=sys.stderr)
    (HERE / "report.md").write_text("\n".join(REPORT) + "\n")
    sys.exit(0 if ok else 1)

# FashionSigLIP build report

Built 2026-12-20 18:51 UTC

## Repo files  ``` .gitattributes README.md config.json marqo_fashionSigLIP.py model.safetensors onnx/text_model.onnx onnx/text_model_bnb4.onnx onnx/text_model_fp16.onnx onnx/text_model_int8.onnx onnx/text_model_q4.onnx onnx/text_model_q4f16.onnx onnx/text_model_quantized.onnx onnx/text_model_uint8.onnx onnx/vision_model.onnx onnx/vision_model_bnb4.onnx onnx/vision_model_fp16.onnx onnx/vision_model_int8.onnx onnx/vision_model_q4.onnx onnx/vision_model_q4f16.onnx onnx/vision_model_quantized.onnx onnx/vision_model_uint8.onnx open_clip_config.json open_clip_model.safetensors open_clip_pytorch_model.bin preprocessor_config.json special_tokens_map.json spiece.model tokenizer.json tokenizer_config.json ``` 
### config.json  ```json {
  "auto_map": {
		"AutoConfig": "marqo_fashionSigLIP.MarqoFashionSigLIPConfig",
		"AutoModel": "marqo_fashionSigLIP.MarqoFashionSigLIP",
    "AutoProcessor": "marqo_fashionSigLIP.MarqoFashionSigLIPProcessor"
	},
  "open_clip_model_name": "hf-hub:Marqo/marqo-fashionSigLIP",
  "model_type": "siglip"
} ``` 
### preprocessor_config.json  ```json {
  "auto_map": {
    "AutoProcessor": "marqo_fashionSigLIP.MarqoFashionSigLIPProcessor"
	},
  "do_normalize": true,
  "do_rescale": true,
  "do_resize": true,
  "do_convert_rgb": true,
  "image_processor_type": "SiglipImageProcessor",
  "image_mean": [
    0.5,
    0.5,
    0.5
  ],
  "processor_class": "marqo_fashionSigLIP.MarqoFashionSigLIPProcessor",
  "resample": 3,
  "rescale_factor": 0.00392156862745098,
  "size": {
    "height": 224,
    "width": 224
  },
  "image_std": [
    0.5,
    0.5,
    0.5
  ]
} ``` 
### tokenizer_config.json  ```json {
  "added_tokens_decoder": {
    "0": {
      "content": "<pad>",
      "lstrip": true,
      "normalized": true,
      "rstrip": true,
      "single_word": false,
      "special": true
    },
    "1": {
      "content": "</s>",
      "lstrip": true,
      "normalized": true,
      "rstrip": true,
      "single_word": false,
      "special": true
    },
    "2": {
      "content": "<unk>",
      "lstrip": true,
      "normalized": true,
      "rstrip": true,
      "single_word": false,
      "special": true
    },
    "32000": {
      "content": "<extra_id_99>",
      "lstrip": true,
      "normalized": false,
      "rstrip": true,
      "single_word": false,
      "special": true
    },
    "32001": {
      "content": "<extra_id_98>",
      "lstrip": true,
      "normalized": false,
      "rstrip": true,
      "single_word": false,
      "special": true
    },
    "32002": {
      "content": "<extra_id_97>",
      "lstrip": true,
      "normalized": false,
      "rstrip": true,
      "single_word": false,
      "special": true
    },
    "32003": {
      "content": "<extra_id_96>",
      "lstrip": true,
      "normalized": false,
      "rstrip": true,
      "single_word": false,
      "special": true
    },
    "32004": {
      "content": "<extra_id_95>",
      "lstrip": true,
      "normalized": false,
      "rstrip": true,
      "single_word": false,
      "special": true
    },
    "32005": {
      "content": "<extra_id_94>",
      "lstrip": true,
      "normalized": false,
      "rstrip": true,
      "single_word": false,
      "special": true
    },
    "32006": {
      "content": "<extra_id_93>",
      "lstrip": true,
      "normalized": false,
      "rstrip": true,
      "single_word": false,
      "special": true
    },
    "32007": {
      "content": "<extra_id_92>",
      "lstrip": true,
      "normalized": false,
      "rstrip": true,
      "single_word": false,
      "special": true
    },
    "32008": {
      "content": "<extra_id_91>",
      "lstrip": true,
      "normalized": false,
      "rstrip": true,
      "single_word": false,
      "special": true
    },
    "32009": {
      "content": "<extra_id_90>",
      "lstrip": true,
      "normalized": false,
      "rstrip": true,
      "single_word": false,
      "special": true
    },
    "32010": {
      "content": "<extra_id_89>",
      "lstrip": true,
      "normalized": false,
      "rstrip": true,
      "single_word": false,
      "special": true
    },
    "32011": {
      "content":  ``` 
### open_clip_config.json  ```json {
  "model_cfg": {
    "embed_dim": 768,
    "init_logit_bias": -10,
    "custom_text": true,
    "vision_cfg": {
      "image_size": 224,
      "timm_model_name": "vit_base_patch16_siglip_224",
      "timm_model_pretrained": false,
      "timm_pool": "map",
      "timm_proj": "none"
    },
    "text_cfg": {
      "context_length": 64,
      "vocab_size": 32000,
      "hf_tokenizer_name": "timm/ViT-B-16-SigLIP",
      "tokenizer_kwargs": {
        "clean": "canonicalize"
      },
      "width": 768,
      "heads": 12,
      "layers": 12,
      "no_causal_mask": true,
      "proj_bias": true,
      "pool_type": "last",
      "norm_kwargs": {
        "eps": 1e-06
      }
    }
  },
  "preprocess_cfg": {
    "mean": [
      0.5,
      0.5,
      0.5
    ],
    "std": [
      0.5,
      0.5,
      0.5
    ],
    "interpolation": "bicubic",
    "resize_mode": "squash"
  }
} ``` 
open_clip preprocess: Compose(
    Resize(size=(224, 224), interpolation=bicubic, max_size=None, antialias=True)
    MaybeConvertMode()
    MaybeToTensor()
    Normalize(mean=[0.5, 0.5, 0.5], std=[0.5, 0.5, 0.5])
)
open_clip logit_scale=91.862 logit_bias=0.000
open_clip token ids: [262, 266, 1304, 267, 262, 266, 262, 6843, 298, 5089, 1, 1, 1, 1, 1, 1]
Text model: onnx/text_model.onnx; inputs [('input_ids', ['batch_size', 'sequence_length'], 'tensor(int64)')]; outputs [('text_embeds', ['batch_size', 768])]
Vision fp32: onnx/vision_model.onnx; candidates: ['onnx/vision_model_q4.onnx', 'onnx/vision_model_bnb4.onnx', 'onnx/vision_model_quantized.onnx', 'onnx/vision_model_int8.onnx', 'onnx/vision_model_uint8.onnx']
Vision inputs [('pixel_values', ['batch_size', 3, 224, 224], 'tensor(float)')]; outputs [('image_embeds', ['batch_size', 768])]
text output text_embeds: mean cosine vs open_clip = 1.0000
skip File:Buzo Andino.JPG: HTTP Error 429: Too many requests (f061ab2)
skip File:Dunkles Sweatshirt mit hellem Ornament.jpg: HTTP Error 429: Too many requests (f061ab2)
Eval images: 71
vision output image_embeds: mean cosine vs open_clip (our preprocessing vs theirs) = 0.9920
onnx/vision_model_q4.onnx: 61.2 MB, cosine vs fp32 mean 0.9743 min 0.9419
onnx/vision_model_bnb4.onnx: 55.4 MB, cosine vs fp32 mean 0.9749 min 0.9507
onnx/vision_model_quantized.onnx: 94.0 MB, cosine vs fp32 mean 0.9875 min 0.9713
onnx/vision_model_int8.onnx: 94.0 MB, cosine vs fp32 mean 0.9870 min 0.9487
onnx/vision_model_uint8.onnx: 94.0 MB, cosine vs fp32 mean 0.9875 min 0.9713
**Chosen vision model: onnx/vision_model_bnb4.onnx (55.4 MB)**
Wrote /home/runner/work/fynn-wardrobe/fynn-wardrobe/public/ml/fashion/labels.json (203 kB) and vision.onnx
Current ImageNet classifier on the same photos: correct 24/71, confident answer on 47/71 (otherwise the app falls back to shape guesses)
FashionSigLIP top-1 49/71 = 69.01%; top-3 64/71 = 90.14%
Per category: Polo_shirts 8/10; Hoodies 5/10; T-shirts 8/10; Sweatshirts 5/10; Dress_shirts 7/10; Jeans 8/10; Cardigans 8/10; Sneakers 0/1

## Zero-shot check on Wikimedia Commons category photos

(Category photos are noisy: some show people, logos or several garments.)

| category | file | truth | top-3 |
|---|---|---|---|
| Polo_shirts | A textile label showing the difference in average heigh | top/polo | top/polo 1.00, top/t-shirt 0.00, top/shirt 0.00 |
| Polo_shirts | Assortimento di polo in vari colori.jpg | top/polo | top/polo 0.88, top/shirt 0.08, outerwear/cardigan 0.01 |
| Polo_shirts | Auto-portrait de Van gogh realisé en 2000 polos - Tokyo | top/polo | accessory/scarf 0.56, bottom/jeans 0.13, footwear/sandals 0.04 |
| Polo_shirts | Belarusian Vyshyvanka 2026-10-24 114334.jpg | top/polo | top/polo 0.95, top/blouse 0.03, top/t-shirt 0.01 |
| Polo_shirts | East spring 2016 polo tee but sideways.jpg | top/polo | top/polo 0.26, accessory/bag 0.11, top/sweater 0.10 |
| Polo_shirts | Erie Raptors Jersey.jpeg | top/polo | top/polo 0.99, top/t-shirt 0.01, top/shirt 0.00 |
| Polo_shirts | Example od a polo Replica with logos on the chest, a bi | top/polo | top/polo 0.99, top/t-shirt 0.00, top/shirt 0.00 |
| Polo_shirts | Expensive little children clothing 2026-11-18 formal.jp | top/polo | top/shirt 0.53, top/blouse 0.38, top/polo 0.04 |
| Polo_shirts | Farm-Fresh shirt polo.png | top/polo | top/polo 0.71, top/t-shirt 0.23, top/shirt 0.05 |
| Polo_shirts | Fumarel piqué polo shirt.jpg | top/polo | top/polo 0.90, top/shirt 0.07, top/blouse 0.01 |
| Hoodies | "Vaccinated" hoodie on sale, reference to COVID-19.jpg | top/hoodie | top/hoodie 0.96, top/t-shirt 0.02, top/sweater 0.01 |
| Hoodies | 2000 Walter van Beirendonck looks from the 'Gender?' co | top/hoodie | onepiece/jumpsuit 0.37, top/hoodie 0.20, bottom/joggers 0.08 |
| Hoodies | 2008 Butterfly Hoodie by Damien Hirst for Adrian Nyman  | top/hoodie | onepiece/dress 0.39, top/hoodie 0.35, outerwear/blazer 0.07 |
| Hoodies | 2008 Butterfly Hoodie by Damien Hirst for Adrian Nyman  | top/hoodie | onepiece/dress 0.68, outerwear/blazer 0.09, outerwear/coat 0.07 |
| Hoodies | 2014TIBE Day6 Hall1 Visitors Set on Floor Looking Books | top/hoodie | accessory/bag 0.73, bottom/trousers 0.05, footwear/sneakers 0.04 |
| Hoodies | A man reading a magazine.jpg | top/hoodie | top/hoodie 0.31, accessory/scarf 0.21, top/sweater 0.08 |
| Hoodies | A woman causal style in spring 2021.jpg | top/hoodie | top/hoodie 0.93, top/sweater 0.04, top/blouse 0.01 |
| Hoodies | Anaïs Bornet.jpg | top/hoodie | top/hoodie 0.93, outerwear/coat 0.05, outerwear/jacket 0.01 |
| Hoodies | Bagages à Paris.jpg | top/hoodie | bottom/jeans 0.54, accessory/bag 0.35, outerwear/jacket 0.02 |
| Hoodies | Boemfloef in the morning.jpg | top/hoodie | top/hoodie 0.96, top/sweater 0.02, bottom/joggers 0.00 |
| T-shirts | 02123jfClothes shirts pants in Philippinesfvf 05.jpg | top/t-shirt | top/t-shirt 0.98, top/tank top 0.02, top/shirt 0.00 |
| T-shirts | 02123jfClothes shirts pants in Philippinesfvf 06.jpg | top/t-shirt | top/sweater 0.61, top/t-shirt 0.33, top/blouse 0.02 |
| T-shirts | 12a.DCCenter.WDC.26June2015 (19187985982).jpg | top/t-shirt | accessory/scarf 0.70, top/t-shirt 0.12, top/shirt 0.03 |
| T-shirts | 2008 DNC (2806861692).jpg | top/t-shirt | top/t-shirt 0.95, top/shirt 0.01, footwear/sneakers 0.01 |
| T-shirts | 2011 Wytheville Vendor Show (5518023741).jpg | top/t-shirt | top/t-shirt 0.83, top/hoodie 0.03, top/shirt 0.03 |
| T-shirts | 2018-08-20 EMMA Mainz-1930.jpg | top/t-shirt | top/t-shirt 0.96, top/polo 0.01, top/shirt 0.01 |
| T-shirts | 20181201 132511 Xmas check list, Poland.jpg | top/t-shirt | top/t-shirt 0.95, top/tank top 0.03, top/sweater 0.01 |
| T-shirts | 20181201 132610 meet me under the mistletoe.jpg | top/t-shirt | top/t-shirt 0.94, top/tank top 0.03, top/blouse 0.01 |
| T-shirts | 2023-07-13-16 Jugendlager AB Schwanenstadt in Ruestorf  | top/t-shirt | top/t-shirt 0.98, top/shirt 0.01, top/polo 0.00 |
| T-shirts | 50 shades of hay (7754455212).jpg | top/t-shirt | top/t-shirt 0.88, top/blouse 0.06, top/tank top 0.03 |
| Sweatshirts | Affiche Marga Barry.jpg | top/sweater | top/hoodie 0.97, top/sweater 0.03, top/t-shirt 0.00 |
| Sweatshirts | Agrisfak.jpg | top/sweater | accessory/scarf 0.63, top/sweater 0.09, top/hoodie 0.06 |
| Sweatshirts | Alhilal Fc (67011313).jpeg | top/sweater | top/sweater 0.80, top/t-shirt 0.11, top/shirt 0.03 |
| Sweatshirts | AnarchicAdjustment1986.png | top/sweater | top/sweater 0.91, top/t-shirt 0.03, top/hoodie 0.03 |
| Sweatshirts | Buzo Andino reves.JPG | top/sweater | bottom/joggers 0.36, top/sweater 0.26, onepiece/jumpsuit 0.21 |
| Sweatshirts | BUZO.jpg | top/sweater | top/hoodie 0.98, top/sweater 0.01, outerwear/jacket 0.00 |
| Sweatshirts | Cost analysis of a $40 retail sweatshirt.JPG | top/sweater | top/sweater 0.97, top/hoodie 0.02, outerwear/cardigan 0.00 |
| Sweatshirts | Fastcolors-men fashion sweatshirt-back-printed.jpg | top/sweater | top/hoodie 0.98, top/sweater 0.01, footwear/sneakers 0.00 |
| Sweatshirts | Generra Hypercolor sweatshirt (cropped).jpg | top/sweater | top/sweater 0.95, top/hoodie 0.03, top/t-shirt 0.01 |
| Sweatshirts | Generra Hypercolor sweatshirt.jpg | top/sweater | top/sweater 0.93, top/hoodie 0.03, top/t-shirt 0.02 |
| Dress_shirts | 20250324 164624 March 2025 in Białystok.jpg | top/shirt | outerwear/blazer 0.63, top/shirt 0.13, footwear/loafers 0.06 |
| Dress_shirts | 20250324 170041 March 2025 in Białystok.jpg | top/shirt | top/shirt 0.61, outerwear/blazer 0.09, accessory/hat 0.07 |
| Dress_shirts | Arnaud Rousseau Dress Shirt with a Modern Spread Collar | top/shirt | top/shirt 0.92, top/blouse 0.07, top/polo 0.01 |
| Dress_shirts | Arrow Dress Shirt producing in a RMG factory of Banglad | top/shirt | top/shirt 0.94, top/blouse 0.04, top/polo 0.01 |
| Dress_shirts | Arrow USA 1851 displaysC.jpg | top/shirt | top/shirt 0.55, top/polo 0.18, bottom/shorts 0.14 |
| Dress_shirts | Arrow USA 1851 mens apparelE.jpg | top/shirt | bottom/trousers 0.42, outerwear/blazer 0.42, top/shirt 0.04 |
| Dress_shirts | Arrow USA 1851 shirtsB.jpg | top/shirt | bottom/trousers 0.38, top/shirt 0.32, bottom/shorts 0.08 |
| Dress_shirts | Austrian scout uniform current and old version.jpg | top/shirt | top/shirt 0.89, top/blouse 0.03, outerwear/coat 0.02 |
| Dress_shirts | Blue Business Shirt.jpg | top/shirt | top/shirt 0.94, top/blouse 0.05, top/polo 0.01 |
| Dress_shirts | Button down dress shirts for men.jpg | top/shirt | top/shirt 0.92, outerwear/blazer 0.02, top/blouse 0.01 |
| Jeans | 2 Tone HOUSE (25117816387).jpg | bottom/jeans | footwear/sandals 0.27, accessory/scarf 0.08, top/sweater 0.06 |
| Jeans | 2023-06-07 BUGA Mannheim 107.jpg | bottom/jeans | bottom/jeans 0.96, bottom/shorts 0.03, bottom/trousers 0.00 |
| Jeans | 3D Crinkle on Dummy.jpg | bottom/jeans | bottom/jeans 0.98, bottom/trousers 0.01, bottom/shorts 0.00 |
| Jeans | 501xx-back.jpg | bottom/jeans | bottom/jeans 1.00, bottom/trousers 0.00, bottom/shorts 0.00 |
| Jeans | 501xx-front.jpg | bottom/jeans | bottom/jeans 0.99, bottom/shorts 0.00, bottom/trousers 0.00 |
| Jeans | 501xx-red-tab-one-side.jpg | bottom/jeans | bottom/jeans 0.99, bottom/shorts 0.00, bottom/trousers 0.00 |
| Jeans | 501xx-rivet-back.jpg | bottom/jeans | bottom/jeans 0.97, outerwear/vest 0.00, accessory/belt 0.00 |
| Jeans | 501xx-rivet.jpg | bottom/jeans | bottom/jeans 0.99, bottom/shorts 0.01, bottom/trousers 0.00 |
| Jeans | 501xx-v-stitch.jpg | bottom/jeans | bottom/jeans 0.96, outerwear/jacket 0.01, bottom/shorts 0.01 |
| Jeans | 60s LL Aviakit labels.jpg | bottom/jeans | outerwear/jacket 0.29, accessory/belt 0.25, outerwear/coat 0.15 |
| Cardigans | Aran cardigan.jpg | outerwear/cardigan | outerwear/cardigan 0.99, top/sweater 0.01, outerwear/jacket 0.00 |
| Cardigans | Beige gestreept vest met lange mouwen en rode en zwarte | outerwear/cardigan | outerwear/cardigan 0.77, outerwear/blazer 0.11, top/sweater 0.04 |
| Cardigans | Beppinsan (16).jpg | outerwear/cardigan | outerwear/cardigan 0.89, bottom/shorts 0.03, bottom/trousers 0.02 |
| Cardigans | Beppinsan (17).jpg | outerwear/cardigan | outerwear/cardigan 0.62, outerwear/blazer 0.09, top/shirt 0.07 |
| Cardigans | Buddys cardigan, Buddy Holly Center, Lubbock, TX.jpg | outerwear/cardigan | outerwear/cardigan 0.63, top/sweater 0.09, outerwear/coat 0.05 |
| Cardigans | Cardigan (clothing).jpg | outerwear/cardigan | outerwear/jacket 0.46, outerwear/cardigan 0.20, outerwear/vest 0.15 |
| Cardigans | Cardigan Cropped.jpg | outerwear/cardigan | outerwear/cardigan 0.90, top/blouse 0.05, outerwear/vest 0.02 |
| Cardigans | Cardigan, sweater.JPG | outerwear/cardigan | outerwear/cardigan 0.97, top/blouse 0.01, top/sweater 0.01 |
| Cardigans | Example of binge knitting.jpg | outerwear/cardigan | outerwear/cardigan 0.98, top/sweater 0.01, top/blouse 0.00 |
| Cardigans | Fleecejacke 3.jpg | outerwear/cardigan | outerwear/jacket 0.30, outerwear/blazer 0.20, outerwear/coat 0.15 |
| Sneakers | Une femme devant le mur d'un dispensaire de santé à Cas | footwear/sneakers | bottom/jeans 0.42, bottom/joggers 0.27, footwear/sneakers 0.17 |

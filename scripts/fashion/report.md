# FashionSigLIP build report

Built 2026-12-20 03:13 UTC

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

## FAILED

```
Traceback (most recent call last):
  File "/home/runner/work/fynn-wardrobe/fynn-wardrobe/scripts/fashion/build.py", line 262, in <module>
    main()
  File "/home/runner/work/fynn-wardrobe/fynn-wardrobe/scripts/fashion/build.py", line 64, in main
    import torch, open_clip
  File "/opt/hostedtoolcache/Python/3.11.18/x64/lib/python3.11/site-packages/open_clip/__init__.py", line 3, in <module>
    from .coca_model import CoCa
  File "/opt/hostedtoolcache/Python/3.11.18/x64/lib/python3.11/site-packages/open_clip/coca_model.py", line 10, in <module>
    from .transformer import (
  File "/opt/hostedtoolcache/Python/3.11.18/x64/lib/python3.11/site-packages/open_clip/transformer.py", line 11, in <module>
    from .utils import to_2tuple, feature_take_indices
  File "/opt/hostedtoolcache/Python/3.11.18/x64/lib/python3.11/site-packages/open_clip/utils.py", line 9, in <module>
    from torchvision.ops.misc import FrozenBatchNorm2d as FrozenBatchNorm2d
  File "/opt/hostedtoolcache/Python/3.11.18/x64/lib/python3.11/site-packages/torchvision/__init__.py", line 8, in <module>
    from torchvision import (
  File "/opt/hostedtoolcache/Python/3.11.18/x64/lib/python3.11/site-packages/torchvision/_meta_registrations.py", line 163, in <module>
    @torch.library.register_fake("torchvision::nms")
     ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
  File "/opt/hostedtoolcache/Python/3.11.18/x64/lib/python3.11/site-packages/torch/library.py", line 1280, in register
    use_lib._register_fake(
  File "/opt/hostedtoolcache/Python/3.11.18/x64/lib/python3.11/site-packages/torch/library.py", line 355, in _register_fake
    handle = entry.fake_impl.register(
             ^^^^^^^^^^^^^^^^^^^^^^^^^
  File "/opt/hostedtoolcache/Python/3.11.18/x64/lib/python3.11/site-packages/torch/_library/fake_impl.py", line 91, in register
    lib.impl(self.qualname, meta_kernel, "Meta", allow_override=allow_override)
  File "/opt/hostedtoolcache/Python/3.11.18/x64/lib/python3.11/site-packages/torch/library.py", line 497, in impl
    if torch._C._dispatch_has_kernel_for_dispatch_key(
       ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
RuntimeError: operator torchvision::nms does not exist

```

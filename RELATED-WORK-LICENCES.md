# Related work and licence checks

Checked on 26 December 2026. These projects are references. Their source code and model weights are not included in Rulelight.

- [LangExtract licence](https://github.com/google/langextract/blob/main/LICENSE) is Apache 2.0. Its [source grounding](https://github.com/google/langextract) is relevant to the proposal and verification approach. Rulelight implements its own checks.
- [Open Terms Archive Engine licence](https://github.com/OpenTermsArchive/engine/blob/main/LICENSE) is EUPL 1.2. Its document versioning is relevant prior work. No code was copied.
- [Qwen2.5 0.5B Instruct licence](https://huggingface.co/Qwen/Qwen2.5-0.5B-Instruct/raw/main/LICENSE) is Apache 2.0. The [ONNX community card](https://huggingface.co/onnx-community/Qwen2.5-0.5B-Instruct/raw/main/README.md) identifies the base model but does not state a licence in that card. The separate ONNX artifact licence, download size and browser compatibility remain unverified. It is not bundled.

The optional local model trial uses a different 1.5B model and is documented in [MODEL-TRIAL.md](MODEL-TRIAL.md). Its recorded development results cannot establish independent user benefit.

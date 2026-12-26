# Synthetic fee and exemption regression

The 44-case independently authored fixture was frozen before the first run.
The original result is preserved in pre-scoped-price-results.json. It found
1 of 30 structured changes and no false positives across 14 controls.

After inspecting the fixture, development added scoped price comparisons and
explicit exemption transitions. The current results.json reports 18 of 30
structured changes and no false positives across 14 controls. The evaluator
also normalizes zero-fee equivalence. These are development-exposed results.
They do not establish blind accuracy or general performance on public prose.

Review prompts never count as structured detections. Some labels assume USD
for bare dollar signs, which the product refuses to infer without context.
Zero false positives on 14 controls is limited evidence.

Run `node experiments/blind-fee-exemption/evaluate.mjs` from the project root.
A new independently frozen public-prose set is needed for a blind claim.

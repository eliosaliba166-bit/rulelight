# Review queue evidence proxy

Evaluate the actual hybrid review queue on ConditionalQA development documents.
Use the existing public development question evidence labels and source
serialization from conditionalqa/product-transfer.mjs. No training or tuning.
Skip documents rejected by the product input limit. Analyze each notice against
itself and retain previous-side queue entries. Compare source order,
condition-only order, and the product's suggested priority order.

For each answerable question, a queue item is a proxy hit if its normalized
source quote contains a gold evidence passage or is contained in one, with at
least 25 characters in the shorter string. This deliberately loose overlap
measure can include partial evidence and repeated text. Report first-hit MRR,
hit@5, all questions excluded and those with no matching queue item. Report a
paired document-cluster bootstrap interval for suggested minus condition-only
MRR, 2,000 resamples, seed 20270104. Questions sharing a document stay together.

This is development-exposed, task-mismatched evidence. It measures retrieval
of passages relevant to a supplied question by a query-independent queue.
It cannot establish correct requirement labels, policy decisions, editor
benefit, or a blind notice-change score. ConditionalQA labels are not legal
judgments. Retain its CC BY-SA 4.0 attribution in ../conditionalqa/README.md.
Do not tune the product against these results.

Correction to v1. Its condition comparator also prioritized classifier tier 1. This version prioritizes only tier 2 conditions, preserving source order for all other items. The v1 result is retained. No product changes or tuning follow from v1.

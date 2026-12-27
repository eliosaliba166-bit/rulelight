# Federal public-sentence mutation protocol v2

This is a new US federal-only source collection from USA.gov, USCIS, IRS and
SSA pages. It excludes the canonical URLs and exact sentences selected for v1.
V1 included some US federal sources, so the source family is not wholly unseen.
The selected text is public federal government web content. Pages can change
and are not archived snapshots. Source lines are web-view line numbers.

The source selection seed is 20261228. Each row has a single preselected
replacement or is control-only. Every source sentence also runs unchanged as
a control. Hypothetical edits do not assert real policy changes. Both modes
use the same scoring rules as v1. A change needs a matching structured finding
with source quotes on both sides. Review flags do not earn recall. Report all
misses, unexpected findings and false controls. Bootstrap source sentences and
their trials together with seed 20261229 and 2,000 resamples.

This is a constructed, development-exposed test, not an independently labelled
blind evaluation or user study. The sample is not representative of all notices.
Run `node experiments/real-sentence-mutation-v2/evaluate.mjs --write` from the
Rulelight root. Freeze hashes before the first product run. Never tune on this
corpus after that run.

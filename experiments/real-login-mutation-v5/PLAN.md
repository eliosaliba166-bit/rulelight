# Login.gov public help sentence transfer

The source family is the US Login.gov public help center, separate from
Digital.gov operational guidance in v4. Both are GSA projects. Source pages
are pinned to commit 44d520508204c328cbd5c65df6909654e5545f70 and each sentence
records its Git blob hash and line. The repository declares US public-domain /
CC0 status. Plain sentences were selected from 25 pages, excluding markup,
links and quoted blocks. This is a convenience sample, not a blind test.

Before the first product run, select all 12 sentences with exactly one
lowercase must/may or numeric day count and 108 seeded controls. Shuffle
with seed 20261229. Replace must with may, may with must, or the day count
with the next integer. These are hypothetical edits, not policy changes.
The modal metric requires a source-matched required/optional finding. The
duration metric requires the source-bound period prompt. Other guidance
is outside those tasks. Review queues are not detections.

Report all misses, unexpected results, false controls and coverage. Use
2,000 sentence bootstrap samples with seed 20261230. Zero-event intervals
do not establish a zero error rate on unseen text. Do not tune on this corpus
after its first product run. Run node evaluate.mjs --write from this folder
or node experiments/real-login-mutation-v5/evaluate.mjs --write from the root.

# Statutory sentence mutation protocol v3

The source family is US federal statutory text, distinct in genre from the
agency notice and guidance pages in v1 and v2. The legal jurisdiction overlaps.
Source text was viewed through Cornell LII. Only statutory text is included,
with editorial notes excluded. US federal statutory text is public domain
under 17 USC 105. Links and web-view line numbers identify the displayed text.
The source can change. No endorsement is implied.

Source selection used seed 20261230 over available short statutory sentences.
Each source contributes at most 25 quoted words. Sentences were selected
before running the product, prioritizing a single explicit modal for mutation.
The first 100 eligible modal sentences and first 20 controls form the corpus.
This is a convenience sample, not representative legal or notice language.

For a mutation, change the one stated modal according to the recorded mapping.
These are hypothetical wording changes, not claims of actual legal amendments.
A structured required/optional finding with source quotes earns credit. This
is a conservative proxy for modality change and cannot establish legal meaning.
Unchanged sentences are controls. Review queues do not count as detections.
Report all misses, unexpected findings and false controls. Bootstrap source
sentences and their trials together using seed 20261231 and 2,000 resamples.

This is development-exposed constructed testing, not blind evaluation or
observed editor outcomes. Do not tune on this corpus after the first run.
Run node experiments/real-sentence-mutation-v3/evaluate.mjs --write.

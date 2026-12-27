# Real-sentence mutation protocol v1

The corpus contains short verbatim public guidance sentences, selected from
GOV.UK and US federal agency web pages. Source URLs and the web-view line
numbers are recorded per sentence. GOV.UK text is used under the Open
Government Licence where applicable. US federal agency text is treated as
government work. Linked pages can change and are not archived snapshots.
The corpus is a convenience sample, skewed toward obligation language.

Each row has an explicit, preselected one-span mutation or is control-only.
The evaluator checks the span occurs once, constructs the replacement, and
also runs the unchanged sentence as a control. Mutated text is hypothetical
and never represents a real policy change. Selection seed 20261226 was used
to order source pages. Bootstrap seed 20261227 and 2,000 resamples are fixed.

Both rules and hybrid run on every trial. A success requires a structured
changed finding with source quotes on both sides and the expected kind.
Money requires amount claims, obligation requires required/optional claims,
threshold requires an age-limit claim, and date requires a date finding.
Duration thresholds may be outside the product's structured vocabulary.
Other findings are counted as unexpected. Review queue items are reported
separately and do not earn recall. Unchanged controls with any finding count
as false alerts. Intervals resample source sentences with their trials together.
Report every miss and unexpected finding. This is a constructed mutation test,
not blind evaluation, expert adjudication or observed user outcomes.

Run `node experiments/real-sentence-mutation-v1/evaluate.mjs --write` from
the Rulelight root. Never modify this corpus after the first run. Any later
extractor change requires a new source family and seed for fresh evaluation.

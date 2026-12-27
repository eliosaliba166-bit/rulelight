# Slot extraction results

**Label: development-exposed.** This run uses the exposed GOV.UK pairs and labels in `claude-brief/blind-real-v1/public.json` and `gold.json`. Those files are hash checked against the existing `FROZEN.md`. They are AI labelled and not independently adjudicated. This is a development coverage result, not blind accuracy evidence.

## Score

The scorer uses rules mode and prepends each pair's page title as its service scope. It calls the local API and treats any finding as structured. A pair is surfaced when it has a finding, changed statement, review queue entry, exception review, exemption change, or stated deadline.

| Measure | Result |
| --- | ---: |
| Pairs total | 121 |
| In-scope fee, modal, date, threshold, or exception pairs structured | 8/15 (53.3%) |
| In-scope pairs structured or surfaced | 15/15 (100%) |
| Unchanged controls with structured findings | 0/40 |
| Wording-only pairs with structured findings | 1/32 (3.1%) |

The full per-pair output is in `results.json`. It records pair identifiers, labels, structured/surfaced status, and finding types.

## Other acceptance probes

- `claude-brief/repro-morning.mjs` section A: 15/15 new fee wordings structured.
- Section C: 3/3 fee-type mismatch phrasings structured.
- Section D: `exemptionChanges` contains one structured entry for each tested fee exemption boundary.
- Section E: both modal probes have structured findings.
- Root tests: 426 passed, 0 failed.

## Remaining weaknesses

- Three of the 15 in-scope development pairs are surfaced without a structured finding. Fee prose with multiple conditional channels and broad service scope remains difficult to align safely.
- One wording-only pair still receives a structured finding. Slot matching remains conservative lexical alignment and needs broader independent review before interpreting the count as precision.
- The development labels were AI generated from sentence pairs and have no expert adjudication. The hidden set was not accessed.

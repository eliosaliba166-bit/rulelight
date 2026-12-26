# Registration window review

Use the **Registration window extension** example or paste two notices that
contain explicit registration dates. Analyze, open **Review registration
window**, and select the opening and/or closing wording on each side. The
location buttons select the exact source text in the corresponding editor.
Enter the service and cohort, check the full wording, and record the comparison.
Editing a selection or its scope clears the recorded comparison until it is
confirmed again.

The comparison reports differences between local calendar dates. It preserves
the source time and zone wording and does not convert zones or compute elapsed
hours. A missing or different zone leaves the time comparison unresolved.
The record is included in the JSON export, plain-text report and evidence trail.
Restoration rebuilds the comparison from the saved notices and rejects a record
that no longer matches. This review aid does not create a policy finding or
establish that an extension applies to a particular person.

## Limits

The scanner recognizes a small English grammar for explicit registration
openings, closings, deadlines and dates with a named North American zone,
UTC or GMT when provided. It accepts full or abbreviated month names and
month-first or day-first dates. When the year is absent, the reviewer must
enter it for each endpoint. A stated weekday must agree with the year.
Reviewer-supplied years are marked in the record. The scanner does not infer
missing zones, interpret relative dates, resolve exceptions or select the
correct cohort. It excludes some common negations and unrelated subjects,
but can still show superseded or inapplicable wording. Check the full notice.
Text over 16,000 UTF-16 units must first be scoped with the long-notice picker.

An explicit registration deadline extended from one date to another can supply
the proposed closing date. The earlier date must agree with the independently
selected previous notice. Ambiguous dates, conflicting weekdays and conditional
transitions remain unresolved. No time or zone is inferred from the transition.

## Dated source check

The [frozen USCIS probe](experiments/dated-notice-transfer/case.json) compares
short, explicitly excerpted text from the [February 28, 2024 release](https://www.uscis.gov/newsroom/alerts/fy-2025-h-1b-registration-period-and-myuscis-organizational-account-reminders)
and the [March 21, 2024 extension](https://www.uscis.gov/newsroom/alerts/uscis-extends-initial-registration-period-for-fy-2025-h-1b-cap).
The original page now has a later alert banner. The probe uses indexed rendered
text with marked omissions and an authored scope heading, not archived raw
pages. A single author fixed two endpoint labels before evaluation. The old
structured and hybrid extractors found neither endpoint. The new comparison
matched both dates when the unique candidates were selected and scope was
confirmed. This is one related notice pair and is also the development example.
It provides no estimate of general accuracy or human review time.

The [external format check](experiments/registration-external-check/POST-CHANGE.md)
tested two additional official notice pairs from Louisiana and Swindon.
The initial scanner missed all four endpoints. After the formats were examined,
the revised scanner recovered 4/4 endpoints and 2/2 date comparisons with
reviewer-declared years. The evaluator used labels to select candidates.
Both time comparisons remained unresolved without zones. A deliberately false
scope confirmation can still produce a cross-service comparison. These
development-exposed examples do not measure unseen accuracy.

Run `node experiments/dated-notice-transfer/registration-window-evaluate.mjs`
and `node --test registration-window.test.mjs` from this folder.

# Comparing deadlines across notices

Analyze two notices containing explicit application, filing, registration,
submission, petition, renewal, enrollment or grant deadlines. Open
**Compare deadlines across notices** when candidates are available on both
sides. Select each source passage, inspect its context and locate the
wording in the notice. Enter the service and cohort, then confirm that
both passages describe the same group. Record the comparison to include
it in the JSON and text exports.

The comparison reports calendar days only. Missing years require a reviewer-supplied year from the full source,
validates stated weekdays and rejects ambiguous numeric dates and some
conditional language. A proposed from/to extension must agree with the
previous notice's date. The extension scanner can infer a shared year
within the statement and displays that basis in the stated-change panel.
A changed or revised deadline can also be surfaced from explicit
authorization and changed-from wording. Missing years within a transition
may be shared only when date ordering permits.
A reviewer must still check exceptions, time zones and scope.

Editing the scope, selections or supplied year clears confirmation. Editing either
notice invalidates the analysis. Restoring a record recomputes the
comparison against the supplied notices and rejects altered results.
The evidence graph includes both selected source passages. A confirmed
scope remains a human assertion and can be wrong.

Run `node --test deadline-comparison.test.mjs` for unit checks.
Run `node experiments/deadline-comparison-flow/run.mjs` for headless
desktop and narrow-viewport interaction checks.

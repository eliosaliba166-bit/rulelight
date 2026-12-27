# Actual Login.gov help revisions

Four selected excerpt pairs from the US government Login.gov help site.
The source commits and Git blob hashes identify the original English pages.
The project is US public domain / CC0 according to its LICENSE.md. The
excerpts are exact substrings of the corresponding Markdown revisions.
No users or policy outcomes are inferred.

The selected cases were inspected during development. Labels are authored
from the source wording. The duration case changes the verification-code
expiry from 30 to 21 days after request submission. The in-person example
contains a condition and should remain for manual review. The ID list adds
an accepted option, which is not a mandatory document. The control retains
the same expiry sentence despite surrounding delivery-text changes.

Evaluate only the structured relative-duration comparison in this probe.
It requires the same wording and anchor on both sides and explicit human
review of service scope. Report all other structured findings separately.
The two modes use the same selected excerpts. One positive cannot support a
general accuracy claim. Record both pre-fix and post-fix results. No tuning
on the separate frozen mutation corpus is permitted.

Run node experiments/login-help-revisions/evaluate.mjs --write=before or
--write=after from the project root at the corresponding build.

# Source evidence finder

## Limit search to source sections

Open **Find source evidence for a question**, then **Limit search to source
sections**. Select a section independently for each notice. The selector
distinguishes repeated headings by line and includes descendants when a parent
is chosen. Check that both selections refer to the intended service. An invalid
section returns no passages. Choosing **Full notice** searches the whole side.

The [scope probe](experiments/evidence-scope-probe/PROTOCOL.md) constructed
eight service sections from 48 previously inspected hypothetical pairs. With
the correct heading supplied, BM25 top-one target retrieval moved from 38/48
to 41/48. Learned retrieval was 37/48 in both conditions. Other-service
suggestions fell from 158/240 and 155/240 respectively to zero by construction.
When the known target was removed, 195 same-service suggestions remained.
These alternatives are unjudged. The probe does not establish that a reviewer
selects the correct section or that a result answers the question.

After analyzing two notices, open **Find source evidence for a question**.
Enter a question and, if useful, a short fictional scenario. The local
ranker suggests passages from each notice. Each suggestion shows its source
line and heading path. **Locate in notice** selects that exact occurrence.
The finder does not answer the question, change findings or resolve review
items. Inspect the surrounding source and exceptions before acting.

The model runs in the browser without an account or remote API. Questions
and scenarios remain in the current page session and are not included in
review exports. Avoid entering personal information. The BM25 comparison
offers an alternative ordering. Choose **Compare learned and BM25** to see
both ranks for each passage in either method's top five. Repeated text remains
separate by source location. Ranks describe ordering and do not indicate
correctness. When no search terms match, inspect the full
notice or rephrase the question. The ranker can miss relevant passages.

The ranker was trained on a subset of ConditionalQA, by Haitian Sun,
William W. Cohen and Ruslan Salakhutdinov. The [dataset](https://haitian-sun.github.io/conditionalqa/)
is distributed under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).
The [repository](https://github.com/haitian-sun/ConditionalQA) cautions that
its answers are not legally verified. The source workspace contains the
training subset, split notes and reproducible evaluation under
`experiments/conditionalqa/`.

The ranker retrieves text for inspection. Its score is not a probability
and it cannot establish policy correctness, legal applicability or a
reviewer's time savings. The public development labels evaluate question
evidence retrieval. They do not evaluate notice-change detection.

## Public retrieval evaluation

The frozen product ranker was evaluated against ConditionalQA development labels
on 235 of 285 questions. 50 questions exceeded the notice size limit.
On accepted answerable questions, mean reciprocal rank was 0.5615 for the learned
ranker and 0.5016 for BM25. The paired document-bootstrap 95% interval for the
difference was [0.0136, 0.1035]. Recall at five was 0.3654
and 0.3181 respectively. Scoring skipped answerable questions as zero gives MRR
of 0.4579 and 0.4090.

The public development split has distinct document URLs from training,
but some paragraph text overlaps. The interval resamples documents,
and the evaluation measures passage retrieval only. It does not measure
change detection, policy correctness, time saved or actual editor outcomes.
The model was frozen before this transfer evaluation. See the source
workspace for the evaluation code, source hashes and skipped cases.

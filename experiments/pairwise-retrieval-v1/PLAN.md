# Pairwise retrieval experiment v1

Purpose: test whether pairwise training improves passage ordering over the
current pointwise model and BM25 on ConditionalQA development questions.
This is development-exposed evaluation, not a blind policy or user study.

Use the existing training and development splits in experiments/conditionalqa.
Split training by URL using the same deterministic calibration allocation as
its train.mjs. Fit only on the remaining training documents. For each answerable
question use every indexed passage containing a gold evidence string as a
positive. Negatives are the six highest BM25 nonpositives plus up to four
remaining nonpositives sampled by a fixed URL/question/index hash. Train a
linear pairwise logistic ranker on positive-minus-negative product features,
with per-question equal weights, 40 epochs, learning rate 0.02, L2 0.01, Adam.
No calibration or development labels are used to fit weights.

Evaluate once on development questions with at least one indexed gold passage.
Compare MRR and complete evidence in top five against the current product
ranker and BM25 using identical product indexing. Report exclusions, document
counts and a paired document bootstrap 95% interval with 2,000 resamples and
seed 20261227. Both passage orders are not duplicated. No model gain claim
unless the lower bound of MRR difference is above zero against both baselines.
Retain every row and the model hash. No changes to the frozen blind-real set.

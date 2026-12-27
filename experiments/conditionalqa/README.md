# ConditionalQA evidence-ranking experiment

This is a local supervised passage-ranking experiment. It estimates which
paragraphs in a supplied document may help answer a question. It does not
answer the question, determine eligibility, verify policy or establish that a
paragraph is legally applicable.

## Reproduce

```sh
node --test ranker.test.mjs
node train.mjs
node evaluate.mjs
```

Training overwrites `model.json` and evaluation overwrites `results.json`.
Weights and threshold are deterministic for the supplied files and runtime.
Training elapsed time is recorded in the model metadata and will vary.

## Data and attribution

Haitian Sun, William W. Cohen and Ruslan Salakhutdinov,
[*ConditionalQA: A Complex Reading Comprehension Dataset with Conditional Answers*](https://arxiv.org/abs/2110.06884).
The [project page](https://haitian-sun.github.io/conditionalqa/) identifies
the dataset as [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).
Source files come from [the authors' repository](https://github.com/haitian-sun/ConditionalQA/tree/master/v1_0).
The authors warn that answers are not verified by legal professionals and
should only be used for NLP research.

`data/dev.json` contains the development questions. `data/train-subset.json`
selects all questions from 120 training URLs, ordered by a fixed FNV-1a hash
of the URL and then URL. `data/documents-subset.json` contains the associated
documents for those URLs and all 59 development URLs. Source text and labels
are retained, with JSON formatting and subset selection changed. These data
files and derived subsets retain the CC BY-SA 4.0 license.

Original Git blob identifiers for the fetched files are
`train.json` `7b95c03bb8d0164c38bc345e4c786ab0c3f15b33`,
`dev.json` `18897c1134859a6deb23a7368da26d21d6e8d96e`, and
`documents.json` `200464ae6568ee6bf6ce3324485be07d6d678b8a`.

## Method

The 638 training questions cover 120 documents. A deterministic URL split
reserves 20 of those documents for threshold calibration, leaving 100 for
fitting. The model is a regularized linear logistic ranker trained on
per-question class-balanced passage labels for 100 fixed Adam iterations.
The remaining 59 development URLs and 285 questions are used for evaluation
only. No weights or thresholds are selected using development results.

Features include query and scenario overlap, within-document BM25, token
sequence matches, position, length, simple textual cues and question-type
interactions. Document titles and heading labels are deliberately ignored.
The independent fixed baselines use BM25 and normalized token overlap with
the same question and scenario text. The question-only ablation drops the
scenario at inference for all methods without retraining.

Each exact evidence paragraph is a positive. Identical passages are deduplicated
in ranked results before scoring. Recall@k measures the fraction of all
distinct gold passages retrieved in the first k results. Hit@k measures
whether at least one was retrieved. MRR uses the first relevant passage.
Metrics average over answerable questions with evidence. The novel-passage
check removes all passage texts seen in the 120 training documents from both
candidates and gold, excluding questions with no remaining gold.

## Results

See [results.json](results.json) for all metrics, timing and abstention counts.

| Development condition | Learned MRR | BM25 MRR | Learned hit@1 | BM25 hit@1 |
| --- | ---: | ---: | ---: | ---: |
| Full, 271 answerable | 0.5292 | 0.4930 | 0.3727 | 0.3321 |
| Question only, 271 answerable | 0.5286 | 0.4709 | 0.3801 | 0.3173 |
| Novel passages, 265 answerable | 0.5337 | 0.4978 | 0.3736 | 0.3358 |

The full-split paired document-clustered bootstrap 95% interval for the
learned-minus-BM25 MRR difference is [-0.0122, 0.0807]. The novel-passage
interval is [-0.0149, 0.0810]. Both include zero. The split has no shared
document URLs or question IDs, but 352 distinct passage texts overlap.
The novel check removes these texts and six questions lose all gold evidence.

The train-calibrated threshold abstained on 12/14 unanswerable questions
and 180/271 answerable questions. It is unsuitable for automatic answers or
confidence claims. Scores are raw logits. The experiment supports at most
an optional ranking aid, with original passages available for human review.
This is a research dataset for question answering, not a benchmark of
notice-change detection, policy interpretation, reviewer time or real-world
outcomes. The document-disjoint development results are not an untouched
test set or proof of product benefit.

## Browser API

`rank(query, passages, model)` returns sorted `{index, score}` records.
The query can be a string or `{question, scenario?}`. Passages can be
strings or `{text}` objects. Indices refer to the original input order.
`baseline(query, passages, 'bm25' | 'overlap')` returns the same shape.
`shouldAbstain(ranked, model)` is provided for research only. Inputs are
bounded to 2,000 passages, 16,000 characters per passage and 500,000 total
characters. The module has no Node or network dependencies.

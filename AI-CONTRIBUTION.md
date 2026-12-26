# AI contribution

The [verification report](verification.json) records the following comparisons. Tasks differ across rows and cannot be combined into a single accuracy score.

| Task | Rules or baseline | Learned or model approach | Interpretation |
| --- | --- | --- | --- |
| Explicit public fee probe | Rules 30/30 changes | Hybrid 30/30 | No observed gain on these 31 rows. |
| Public holdout v1 | Rules 25/27 changes | Hybrid 25/27 | Both missed two changes. |
| Public holdout v2, no currency context | Rules 0/32 changes | Hybrid 0/32 | Bare dollar signs remain ambiguous. |
| Public holdout v2, declared USD | Rules 28/32 changes | Hybrid 28/32 | Simulated reviewer context helps both equally. |
| Public holdout v3 | Rules 2/15 changes | Hybrid 2/15 | Limited coverage remains a major weakness. |
| Passage retrieval, ConditionalQA development | BM25 MRR 0.5016 | Learned ranker MRR 0.5615 | 221 accepted answerable questions. Fifty of 285 questions exceeded the notice limit. Complete evidence in the top five was 14.0% versus 17.2%. |
| Local annotation suggestions, 28 development excerpts | Rules 9 correct, 0 wrong, 3 missed | Recorded local model 11 correct, 0 wrong, 1 missed | Twelve suggestions were expected. The model and guards were developed on these excerpts. This is a different task from notice comparison. |

The local model trial used Qwen2.5 1.5B with source checks. [Trial details](MODEL-TRIAL.md) and [recorded outputs](local-model-benchmark.json) preserve its limits. No new model run was made for this release. The static build includes the trained classifier and passage ranker and does not include the optional local language model.

The fee and notice fixtures contain related examples and some authored wording. They do not establish performance on independently selected notices. No measured improvement in editor time, critical errors or decisions has been established.

## Selected public notice retrieval check

The [public-pair retrieval check](experiments/public-pair-retrieval/results.json)
uses nine selected pairs and authored queries, with both passage orders.
BM25 placed the revised passage first in 10/18 orderings, versus 9/18 for the
learned ranker. These are nine pairs, not 18 independent observations. The
ranker showed no gain on this check. The query asks for the revised
publication, which may still contain qualifications. This measures retrieval,
not correctness of a policy decision or editor outcomes.

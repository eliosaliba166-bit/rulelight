# AI contribution

Rulelight combines deterministic extraction with a trained passage ranker and review prioritisation; the optional local model has no measured gain on the cited run. These results describe separate tasks, not a combined accuracy score.

| Evidence | Result | Interpretation |
| --- | --- | --- |
| Public-sentence mutations v1, rules | 0/112 changes, 0.0% (bootstrap 95% 0.0%–0.0%); 0/120 false controls observed | Development-exposed synthetic edits, not real policy changes. |
| Public-sentence mutations v1, hybrid | 0/112 changes, 0.0% (bootstrap 95% 0.0%–0.0%); 0/120 false controls observed | Development-exposed synthetic edits, not real policy changes. |
| Public-sentence mutations v2, rules | 1/94 changes, 1.1% (bootstrap 95% 0.0%–3.4%); 0/120 false controls observed | Development-exposed synthetic edits, not real policy changes. |
| Public-sentence mutations v2, hybrid | 1/94 changes, 1.1% (bootstrap 95% 0.0%–3.4%); 0/120 false controls observed | Development-exposed synthetic edits, not real policy changes. |
| Public-sentence mutations v3, rules | 0/100 changes, 0.0% (bootstrap 95% 0.0%–0.0%); 0/120 false controls observed | Development-exposed synthetic edits, not real policy changes. |
| Public-sentence mutations v3, hybrid | 0/100 changes, 0.0% (bootstrap 95% 0.0%–0.0%); 0/120 false controls observed | Development-exposed synthetic edits, not real policy changes. |
| GSA guidance mutations v4, rules | 0/95 structured changes; 0/95 extracted on both sides; 0/120 false controls | Synthetic modality changes in general guidance, outside the supported document-list scope. |
| GSA guidance mutations v4, hybrid | 0/95 structured changes; 0/95 extracted on both sides; 0/120 false controls | Synthetic modality changes in general guidance, outside the supported document-list scope. |
| Login.gov help mutations v5, rules | 0/12 structured changes; 0/120 false controls | Synthetic edits to general help prose. |
| Login.gov help mutations v5, hybrid | 0/12 structured changes; 0/120 false controls | Synthetic edits to general help prose. |
| Section508 guidance v6, rules | 0/18 structured changes; 0/102 false controls | Hypothetical modality edits outside the supported document-list scope. |
| Section508 guidance v6, hybrid | 0/18 structured changes; 0/102 false controls | Hypothetical modality edits outside the supported document-list scope. |
| USWDS guidance v7, rules | 0/7 structured changes; 0/113 false controls | Synthetic modality edits to design guidance, outside document-list scope. |
| USWDS guidance v7, hybrid | 0/7 structured changes; 0/113 false controls | Synthetic modality edits to design guidance, outside document-list scope. |
| Selected Login.gov revisions | 1/1 duration prompts | Developer-selected, gold-assisted excerpts. No independent accuracy claim. |
| Document qualifiers | 16 correct comparisons, 6 correct abstentions, 0 incorrect / 22 cases | Authored development challenge. |
| Public notice dates | 4/9 exact, 5/9 with supplied years | Gold-assisted endpoints and scope. |
| Public-pair retrieval | Learned 9/18, BM25 10/18 | Authored queries, repeated orderings of the same pairs. |
| Review queue evidence proxy | Suggested MRR 0.000, condition-only 0.000; 221 questions | Development-exposed ConditionalQA overlap proxy. Query-independent queue, no editor outcomes. |
| Pairwise retrieval experiment | MRR 0.524 pairwise, 0.561 current ranker, 0.502 BM25; 221 questions | Development-exposed. Pairwise model was not integrated. |
| Literal modal wording, rules | 84/90 review prompts; 0/30 false modal prompts | Development-exposed synthetic word substitutions in ConditionalQA excerpts. Not legal effects. |
| Changed-statement surfacing, surfacing-dev-v1 | 49/49 substantive pairs surfaced; 0/40 unchanged controls; 29/32 wording-only pairs surfaced | development-exposed GOV.UK development data; surfaced statements are not structured interpretations. |
| Typed slots, slots-dev-v1 | 8/15 in-scope structured; 15/15 structured or surfaced; controls 0/40; wording-only 1/32 structured | development-exposed AI-labelled GOV.UK data; not independently adjudicated. |
| AI numeric verifier, ai-verifier-v3 | 5/20 accepted proposals correct; 15 wrong accepts | Development-exposed replay; 0/112 detected and no measured gain. |
| blind-real-v1 baseline on previous build | 0/49 structured | AI-labelled real GOV.UK sentences; development data from now on. No human adjudication. |
| Held-out real GOV.UK set scored by an independent reviewer | Surfaced 28/28 substantive changes; 0/30 unchanged controls surfaced; structured findings 6/28; notice level changed 24/24 and unchanged 0/72 | AI-labelled, no human check; mostly tax and benefit rates outside the interpreted grammar. |
| Blind real-notice evaluation | No score for this build | Independent labels and scoring are still needed. |
| Editor outcomes | None collected | No measured time savings or user benefit. |

The development runs use AI-labelled exposed data without independent adjudication. The held-out set is also AI-labelled with no human or expert check; most substantive changes are tax or benefit rates outside the interpreted grammar. Surfacing is not interpretation. Selection was reviewer-biased, and pairing used token overlap rather than Rulelight. The separate unseen-wording check found 9 of 15 new fee wordings. No editor outcomes measured. AI coding assistance was used during development; see [build chronology](BUILD-CHRONOLOGY.md) for the recorded account.

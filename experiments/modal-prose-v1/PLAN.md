# Modal wording on ConditionalQA source excerpts

This development-exposed challenge tests only whether a literal modal edit
is surfaced for review. It does not label legal effect or real policy changes.
The source is the CC BY-SA 4.0 ConditionalQA document subset. Source URLs and
paragraph offsets are preserved in the corpus. The source dataset was used
elsewhere for retrieval training and evaluation, so this is not blind.

With seed 20261228, select 120 unique sentence excerpts containing exactly
one lowercase must, shall, should or may modal, optionally followed by not.
Use deterministic hash ordering, without consulting Rulelight output. One
quarter are unchanged controls. Replace the remaining modal with a different
literal modal using a seeded choice. Report exact modal-review recall, false
alerts on controls, alternate findings, misses and document-cluster bootstrap
intervals. Retain both rules and hybrid results. A literal wording change
does not prove a change in eligibility or legal effect.

Freeze the corpus, scripts, plan and source hashes before the first run.
Do not tune against this corpus after scoring. Reproduce with the scripts
in this directory. Attribution and source details are in the ConditionalQA
README. This derived corpus remains CC BY-SA 4.0.

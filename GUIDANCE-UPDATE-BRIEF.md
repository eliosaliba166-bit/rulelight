# Guidance update briefs

For a changed finding with previous evidence and one proposed claim, confirm
the finding and record a reason. Choose **Prepare guidance update brief**.
Review the source wording and its context, edit the replacement guidance,
enter an editor or team role, and describe the acceptance check. Add open
questions and save the local draft.

The brief retains the previous and proposed claims, source context, review
reason and editable fields. A table draft uses a verified scope, column and
amount when those fields can be checked. An unresolved table starts blank.
The editor must supply replacement text. The text remains a draft and can
contain mistakes introduced by the reviewer.

Unresolved source excerpts, terminology suggestions and conflicts block the
brief. Scope names can overlap, so conflicts remain blocked until dismissed
with a reason. A confirmed conflict remains blocked. These conservative
checks can also block unrelated work. Resolve the evidence in the review
desk before preparing the brief.

Changing a review reason or introducing a blocker marks a saved draft for
reconfirmation. The earlier text remains available under **Review earlier
draft**. Save it again after checking the current sources and reason. The
JSON and report separate stale drafts from current drafts. The evidence
trail links current briefs to the finding decision and source excerpts.

The tool does not publish guidance, verify legal applicability or determine
an effective date. An empty owner or acceptance check indicates an incomplete
handoff. Source-pair comparisons and findings without a single proposed claim
do not produce briefs in this version.

Different Markdown heading paths across the notices also require manual scope
review. Repeated identical claim quotations are withheld because their surrounding
headings can give them different meanings. Resolve the source context before
drafting. The tool does not currently select a particular occurrence for a brief.

## Checks

In the source workspace, run `node --test update-brief.test.mjs update-brief-context.test.mjs`.
The [headless workflow](experiments/update-brief-flow/run.mjs) exercises
desktop and mobile editing, export, restoration, blocking and recovery.
The [source-based prototype](experiments/review-update-brief/brief.mjs)
documents the distinction between a review record and a handoff.

No independent editor study has measured time, errors or adoption. The
[decision map](STRATEGY-DECISION-TREE.md) records the evidence needed to
evaluate this workflow against manual reading and the existing report.

## Editorial handoff research

GOV.UK's [change-note guidance](https://guidance.publishing.service.gov.uk/writing-to-gov-uk-standards/writing-guidelines/change-notes/)
recommends explaining the change and its relevance to users. Its
[review workflow](https://guidance.publishing.service.gov.uk/publish-update-retire-content/standard-content-types/send-standard-review/)
also records who requested a change and why. Rulelight offers optional,
reviewer-authored change notes and user-impact text in a draft brief. It does
not infer affected users or publish the note. These are workflow design
references, not evidence of observed adoption or benefit.

# Rulelight

**Track** AI for Social Good

## Summary

Rulelight is a local review desk for public-service editors comparing two
notices. It connects potential changes to the original wording and lets a
reviewer prepare a reasoned guidance update.

## The problem

A housing renewal notice can change which documents an applicant must provide.
An editor needs to inspect the previous and proposed wording, check the service
scope and exceptions, and leave a clear record for the next person.

## The workflow

Load two notices and review the source-linked findings. Rulelight keeps
unsupported excerpts available for review. A reviewer can confirm a finding,
record a reason, and prepare an editable guidance brief with an owner role and
an acceptance check. The exported record retains the source evidence and
review decisions. The app does not publish guidance or determine eligibility.

For explicit registration windows, the reviewer can compare opening and closing
dates after confirming the service and cohort. Missing years require a reviewer
declaration. The source finder can search independently selected sections of
each notice, including repeated headings distinguished by source location.

## Technical approach

The local application combines source rules, a trained text classifier, and
passage ranking. The learned passage finder is compared with BM25. The
structured comparison and registration scanner use deterministic checks.
Source locations and human decisions are preserved in the review export.

## Results and limits

On 221 accepted answerable ConditionalQA development questions, learned passage
ranking achieved MRR 0.5615 and BM25 achieved 0.5016. Fifty of 285 questions
exceeded the notice limit. This evaluates retrieval, not editor outcomes.

Two additional official registration examples exposed unsupported date formats.
After development changes, all four endpoints were recovered with
reviewer-supplied years where needed. The evaluator used the known answers to
select candidates. The examples provide no unseen accuracy estimate.

On 48 hypothetical cross-service pairs, selecting the correct heading removed
other-service suggestions by construction. Same-service alternatives remain
unjudged. A separate statutory-text probe found no automatic findings on 89
changed pairs. The grammar is narrow and independent editor benefit remains
unmeasured.

## Demo

The [48-second story](rulelight-story.mp4) follows a fictional housing renewal
change through a saved brief and export. The [extended local demo](rulelight-demo.mp4)
shows additional tools. Both videos are silent and captioned.

## Event work

The local [work record](BUILD-CHRONOLOGY.md) describes the implemented features
and the limits of filesystem timestamps. The owner should verify the actual
event-period contributions and describe any pre-existing work.

## Owner review

Confirm current student eligibility, team membership, access to the code and
the accuracy of the event-work account. Review the official rules and disclose
AI coding assistance accurately. No submission or publication has been made.

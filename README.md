# Rulelight

**Live demo:** https://eliosaliba166-bit.github.io/rulelight/ · **Video:** https://youtu.be/yw-8wZZzkwM

Rulelight helps public-service editors compare notices, inspect source wording and prepare a guidance update with a review record. Findings require human verification. The app does not publish guidance or determine eligibility.

## Run

Use Node.js 22 or newer. Run `node server.mjs` and open the loopback address printed in the terminal. Choose Housing support renewal, analyze the notices, confirm a finding with a reason and prepare the guidance brief.

For a browser-only build, run `node build-static.mjs`. The output is in `dist/static`. The static build includes structured rules and the trained classifier. Optional local language-model integrations require the local server.

## Verify

Run `node --test static-demo.test.mjs exception-review.test.mjs cost-paraphrase.test.mjs registration-transition.test.mjs deadline-transitions.test.mjs`. These checks cover selected features and static/API parity. See the static demo guide and registration review guide for limitations.

## Evidence

The passage ranker was evaluated on ConditionalQA development data. Retrieval metrics do not establish editor outcomes. The optional model trial used development examples. Independent editor benefit remains unmeasured. See the submission draft and work record for scope and limitations.

Third-party notices are in `vendor/`. Related work and licence checks are documented in `RELATED-WORK-LICENCES.md`.

Selected evidence and runnable checks are described in
[EVIDENCE-REPO.md](EVIDENCE-REPO.md). The exported verification report is a
snapshot of the full development workspace.

<!-- EVIDENCE:START -->
| Evidence | Result |
| --- | --- |
| surfacing-dev-v1 | 49/49 substantive surfaced; 0/40 unchanged surfaced; 29/32 wording-only surfaced |
| slots-dev-v1 | 8/15 structured; 15/15 structured or surfaced |
| ai-verifier-v3 | 5/20 accepted fee-kind proposals correct; 15 wrong; no measured gain |
| blind-real-v1 baseline, previous build | 0/49 structured; AI-labelled real GOV.UK sentences, development data from now on |
| Held-out real GOV.UK set, independent reviewer | Surfaced 28/28 substantive changes; 0/30 unchanged controls surfaced; structured findings 6/28; notice level changed 24/24 and unchanged 0/72 |
| Editor outcomes | None collected; no user outcomes measured |
<!-- EVIDENCE:END -->

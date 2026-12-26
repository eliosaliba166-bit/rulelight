# Rulelight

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

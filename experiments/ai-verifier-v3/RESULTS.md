# Independent numeric-fact verifier — development-exposed; 59 pairs; model proposals from a frozen prompt

Offline replay of `claude-brief/model-proposals-dev.json` through `verifier.mjs`, scored against `claude-brief/blind-real-v1/gold.json` using gold kind `fee`:

- Pairs: 59
- Model proposals: 53
- Accepted: 20
- Correct fee-kind accepts: 5
- Wrong accepts: 15
- Rejected by reason: scope 7; pairing 6; quote 4; direction 12; value 2; source 2

This is development-exposed evidence. It supports no AI gain claim. The verifier was not wired into optional local-model mode because the full test suite is not green.

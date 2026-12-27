# Independent source verifier trial

This is an optional local-model experiment, not a production feature or a
blind evaluation. The existing public-sentence v1 corpus was previously
exposed during development. Its mutations are hypothetical. Do not tune on
these results after inference.

The verifier independently parses a small set of complete, single-statement
inputs. It rejects partial quotes, unmatched scope, missing currency or year,
ambiguous dates, qualifications, unsupported fields and reversed values.
Unscoped document statements remain explicitly unscoped. Parsing is deliberately
conservative and does not establish legal applicability.

Compare rules, hybrid, verified model proposals and the union with rules on
the same changes and unchanged controls. Count rejected proposals, invalid
responses and accepted wrong-kind proposals. Report all rows and elapsed time.
Use 2,000 paired change-row bootstrap resamples with seed 20261227. Claim gain
only if the lower 95% bound for union minus rules recall is above zero, there
are no extra false controls and no accepted wrong-kind proposals. This interval
does not establish performance on independent real notices.

Run `node run.mjs` to check hashes without inference. Only after the owner
types “full CPU” in this chat may `node run.mjs --full-cpu` contact the existing
loopback llama.cpp service at port 49322. Record the model licence and file hash
before an authorized run. No service is started or downloaded by this script.

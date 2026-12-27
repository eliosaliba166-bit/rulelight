# Local model ablation plan

Use the frozen public-sentence mutation corpus and its unchanged controls.
The model must propose source quotes, scope, type and values. The verifier
checks exact source substrings and independently parses scope, values and
direction. Unsupported proposals are counted by rejection reason. This guard
is conservative and uses the same supported source grammar as the product.

Compare rules, hybrid, model plus verifier, and the union with rules. Score
the same pair-level changed findings and controls as the mutation protocol.
Report proposals, accepts, rejections, accepted-but-wrong, elapsed time and
paired bootstrap intervals with the frozen seed. Claim gain only if the lower
95% interval for union recall minus rules recall is above zero and union has
no extra false controls. Otherwise report no measured gain.

No local inference is authorized without the owner explicitly typing
“full CPU” in this chat. No model run or independent result is claimed here.
Record model licence and file hash before any authorized run.

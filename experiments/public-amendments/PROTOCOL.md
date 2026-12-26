# Public amendment extraction

The fixture contains 15 short excerpts from distinct public agency documents.
Each entry records its source URL and the explicitly stated old and new dates.
Whitespace was normalized when copied from search-rendered documents. Some
excerpts are sentence fragments. The intended year for a yearless earlier date
is the shared year stated in the same amendment. The source documents should
be checked for full context before any downstream use.

The frozen SHA-256 is enforced by evaluate.mjs. This is a development-exposed
single-document extraction check. The author selected sources and labels after
searching; this is not an independent blind study. It does not test matching
two separate notices, scope identification, or negative-control specificity.
It cannot establish editor outcomes. The result records every miss.

Run `node experiments/public-amendments/evaluate.mjs --write` from the project
root. Compare separately with the synthetic regression and paired normalized
examples. Do not combine their denominators.

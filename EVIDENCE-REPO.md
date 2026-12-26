# Reproducing selected evidence

Use Node.js 22 or newer from the repository root.

    node experiments/fee-language-challenge/evaluate.mjs
    node experiments/blind-fee-exemption/evaluate.mjs
    node experiments/public-amendments/evaluate.mjs
    node experiments/public-notice-pairs/evaluate.mjs
    node experiments/public-pair-retrieval/run.mjs

The fee challenge is authored and development-exposed. The synthetic
regression was frozen before its first run and exposed before later changes.
The public amendment check tests single-document date extraction. Public
notice pairs use manually supplied scope and gold-assisted endpoint selection.
The retrieval comparison uses authored queries and both passage orders.
These results do not establish blind accuracy or independent editor outcomes.

The source URLs, exact excerpts or labelled table cells, and qualifications
are in each fixture. Check the linked source before relying on a date.
The verification JSON is a snapshot of the larger development workspace.
The complete development verification and optional local-model trial are
outside this compact source export. No model download is required here.

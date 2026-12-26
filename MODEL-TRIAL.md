# Local model trial

The optional annotation assistant was exercised with Qwen2.5 1.5B Instruct
Q4_K_M through llama.cpp b13368 on CPU. Requests stayed on loopback. The
reviewer still supplies the service and confirms each suggestion. The model
cannot add a claim directly.

The 28 author-labeled development excerpts contain 12 expected suggestions.
The final local model produced 11 correct suggestions, zero incorrect
suggestions and one miss. The deterministic suggestion baseline produced nine
correct suggestions, zero incorrect suggestions and three misses. These are
observed counts on the same set used for prompt and guard development. They
do not establish performance on unseen notices, user benefit or a contest rank.
The [raw trial](local-model-benchmark.json) includes outputs and timings.
An earlier [trial](local-model-benchmark-v3.json) made one incorrect suggestion
on a sentence contrasting the previous and proposed notice. A source guard now
withholds suggestions for that structure.

The trial used the [Qwen model](https://huggingface.co/Qwen/Qwen2.5-1.5B-Instruct-GGUF)
and [llama.cpp server](https://github.com/ggml-org/llama.cpp/blob/master/tools/server/README.md).
The model SHA-256 was `6a1a2eb6d15622bf3c96857206351ba97e1af16c30d7a74ee38970e434e9407e`.
The Windows CPU runtime archive SHA-256 was
`6ddc1b22f4d41c191097cb1474e6ccc64d76f006c2b178cb04c61e64cddc103f`.
The model and runtime are excluded from the portable archive.

To rerun with your own local files, set `RULELIGHT_LLAMA_EXE` and
`RULELIGHT_GGUF` to their absolute paths, then run
`node local-model-benchmark.mjs`. The benchmark starts and stops its own
loopback server on port 49322 and refuses to use an occupied port. A rerun
overwrites the current raw trial file. Use a separately labeled, frozen set
and independent reviewers before making generalization claims.

# GSA guidance modality transfer

The source family is GSA Digital.gov operational guidance, distinct in genre
from v3 US statutory text. Both share a US federal context. The GSA repository
marks its content public domain / CC0, with exceptions for third-party
dependencies. Only plain prose from resource pages was selected, excluding
linked text, quoted blocks, code and markup. Some guidance describes laws,
so independence of subject matter is limited. Source URLs, line numbers and
Git blob SHA-1 values identify the viewed versions. The live branch may change.

Before running Rulelight, candidates were selected by plain-sentence filters.
All 95 candidates with one lowercase must, shall, may or should were retained.
Twenty-five controls were sampled from candidates without those modals.
A seeded shuffle (20261227) fixed the order. For each modal sentence replace
that modal with may for must/shall, or must for may/should. These are synthetic
wording changes, not actual policy revisions or evidence of legal effect.

Credit requires a structured changed finding with source-matched required and
optional document claims of different kinds. General service guidance is
largely outside this narrow extraction domain. Review queues do not count.
Report all misses, unexpected findings, false controls, coverage and sentence
bootstrap intervals with 2,000 resamples and seed 20261228. The convenience
sample is development-exposed and is not a blind real-notice benchmark.
Do not tune against this corpus after the first product run.

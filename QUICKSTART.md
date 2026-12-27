# Rulelight local review desk

Install Node.js 22 or newer. Extract the archive, open a terminal in the
rulelight folder, and run `node server.mjs`. On Windows, `start.cmd` also starts
the server. Open the local address printed in the terminal. Press Ctrl+C to stop.

Choose an example, analyze the notices, and review the source evidence.
Terminology decisions and annotations can change the comparison. Export the
review record when finished. The export contains the notice text and notes.

For explicit registration dates, open **Review registration window**. Select
the wording for each endpoint, confirm the service and cohort, and record the
comparison. The report retains the source wording and calendar-day differences.
See [Registration window review](REGISTRATION-WINDOW.md) for supported formats
and limitations.

Open **Find source evidence for a question** to locate passages in both notices. The local learned ranker suggests source text for inspection. Search does not resolve findings or determine eligibility. See [Source evidence finder](EVIDENCE-FINDER.md).

For a long notice, open **Select a section from a long notice**. Choose a
heading or highlight an exact range, inspect nearby context and copy it into
the appropriate notice. Only the selected excerpt is compared. See
[Long notice sections](SECTION-PICKER.md) for provenance and limits.

You can load saved HTML notices locally. Check the converted text against the
original file, especially headings, tables and footnotes. The original HTML is
not embedded in the review export.

The default mode runs locally without an account, package installation or
remote API. The optional local AI mode needs an existing Ollama instance and
model. Notice comparison covers a limited English grammar. Review all findings
and unsupported excerpts. The fictional applicant view does not determine
eligibility.

For optional document suggestions, run an existing Ollama model or start
llama.cpp's `llama-server` with a local instruction model on loopback.
For example, use `llama-server --model path/to/model.gguf --host 127.0.0.1 --port 49322 --alias qwen-local --jinja`.
Then choose **Suggest with llama.cpp** inside an unresolved statement's
annotation form. Suggestions require your review and confirmation. Model files
and runtimes are supplied separately. No remote model endpoint is used.

For a notice using a bare dollar sign, open **Currency for ambiguous dollar
signs** and select the currency only after checking each original notice.
The review records that the currency was supplied by the reviewer. Editing a
notice clears its selection.

The **Review record** panel lists open source, terminology and finding decisions.
Resolve or exclude source excerpts, decide terminology, and give each finding a
disposition and reason. After reviewing both complete notices and exceptions,
you can attest and export the record. Any later review change clears the
attestation. A completed record does not authorize publication. Restored records
require a fresh attestation.

Review each deadline, exemption and possible added or missing exception prompt
in its source context. Record a reason and mark any follow-up before completing
the review. Prompt decisions are included in the export and evidence trail.

For a confirmed changed finding, choose **Prepare guidance update brief**.
Review the source context, edit the replacement, add an owner role and
acceptance check, then save the local draft. Open blockers prevent drafting.
An earlier draft needs reconfirmation after a review or source blocker changes.
See [Guidance update briefs](GUIDANCE-UPDATE-BRIEF.md) for the limits.

Use **Compare two unresolved excerpts** to record a human interpretation of
passages from the same service and scope. Select both passages, choose the
outcome, explain the remaining conditions and confirm the scope. A specialist
review outcome leaves the source open. The comparison is included in the
report and evidence trail, and can be removed before attestation.

The fictional applicant view withholds document and budget comparisons when
unresolved excerpts may qualify them. Document quantities and date limits
require separate review. The extracted fee display describes the cited amount.

Try **Policy wording** to inspect an explicit change in evidence options.
The impact preview describes the compared wording and requires human review.
On localhost, JSON exports include a SHA-256 evidence trail when supported.
Run `node verify-lineage.mjs review.json` to check the trail and locate missing
quotations. A valid trail does not authenticate the source or reviewer.

## Build a source-bound document test

Open **Build a source-bound document test** after analyzing the notices.
Select the original passages and any supporting passages for each version.
Enter the document labels, choose whether all or any are required or prohibited,
and add a named condition if needed. Use **Add another rule** for a separate
requirement or prohibition. Explain the scope and assumptions, then
confirm the source scope and document labels. Preview the symbolic examples
before saving. Changing the model clears the confirmations.

Saved tests appear in the review export and report and can be downloaded
individually. Restoration rechecks the linked source locations and recomputes
the result. The model reflects the reviewer's interpretation and cannot resolve
source-review blockers or determine eligibility. Complex interacting rules,
quantities and dates require separate review.

Download two document models to compare their proposed interpretations later.
After checking the shared scope and document labels across both exports, run
`node document-model-check.mjs expected.json candidate.json --confirm-scope-and-labels`.
Exit codes are 0 for equivalent symbolic models, 1 for a difference and 2 for
an inconclusive check. The command compares entered models and does not read
or verify a revised notice.

After confirming a policy finding with a reason, choose **Check a later
revision**. Run the check against a later notice or download its JSON. The
command `node policy-regression-runner.mjs check.json later.txt` returns exit
code 0 for a match, 1 for a difference and 2 for an inconclusive or invalid
check. It compares the cited wording dimension only.

The archive includes `SHA256SUMS.json` with file hashes for integrity checks.
# Run exported document tests

In the fictional applicant view, choose a service, build document regression
tests and use **Run tests on revision** to check a pasted notice locally.
You can also download the JSON. From this folder, run
`node regression-runner.mjs rulelight-document-tests.json revised-notice.txt`.
The notice must be plain text of at most 16,000 characters. The report compares
the extracted document lists for the same scope against the proposed-list
expectations in the suite. Exit codes are 0 for pass, 1 for a mismatch and 2
for an invalid or inconclusive run. Unresolved source text and document age
limits require manual review. Review the generated expectations against the
original source before using them. These checks do not determine eligibility.


## Multi-channel fee evidence

For a published table with **Current fee** and **Fee from [date]** columns,
open **Compare one published fee-change table** above the notice editors. Paste
the pipe-delimited table with its heading and column labels, then load it into
both notices. Analyze to inspect the dated changes and source rows. Check the
effective dates and scope against the complete publication. The multi-channel
panel below is designed for channel columns such as Online and Postal.

Choose **Multi-channel fee evidence**, analyze, and open **Inspect fee schedule
evidence**. Expand an amount to inspect its heading path, column, source row
and candidate notes. The reader supports one pipe-delimited GBP table with
recognized channel names. Pairing requires matching explicit heading paths,
row and channel labels. Marked amounts, duplicates and missing notes remain
withheld for manual review. The preview is included in exports and reports.
Dates, scope and applicability require checking the complete original notices.
The preview does not resolve review items.

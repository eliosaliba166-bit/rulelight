# Long notice sections

Open **Select a section from a long notice** to paste plain text or load a
UTF-8 `.txt` file locally. The source can contain up to 250,000 UTF-16 code
units. Choose a heading or highlight an exact range of up to 16,000 code units.
Heading sections include their subsections through the next heading at the
same or a higher level. Oversized sections remain visible and cannot be copied
as a whole. Plain text can be selected manually.

Use **Search the full source** to find matching bounded excerpts. Search uses
local BM25 ranking over windows of up to 4,000 characters. Select a result and
inspect the surrounding text before copying it. Results can miss cross-window
exceptions and do not establish the correct service scope.

Inspect the preview and nearby text, select the destination, acknowledge the
replacement and copy the excerpt. Repeat for the other notice if needed.
Copying invalidates the current review. The analysis receives the selected
excerpt only. The full source remains in the page until cleared or closed and
is excluded from exports. Clear it when it is no longer needed.

The review records the source name, SHA-256 of the UTF-8 encoding of the
LF-normalized source text, and half-open UTF-16 offsets and line numbers in
that text. The hash describes normalized text, not the original file bytes.
The original source must be retained separately to verify the hash. A restored
record labels the full source as not rechecked. Editing an excerpt marks the
reference as edited and retains the original selection coordinates. Removing a
reference treats the editor as independent text and resets the review.

Only the selected excerpts are compared. Check the complete original notices
for exceptions, definitions, scope and footnotes before attesting. Nearby
text preview may omit relevant context elsewhere in the source. The section
workflow cannot establish that the selected text is sufficient or authentic.

---
id: RR-OTBFPO
type: review-response
title: Open inline editor may flush after the verdict flips
finding: A reload that flips _content while the inline editor is open flushes pending keystrokes, which the server denies.
severity: minor
reason: The server refuses the write and the page shows the error. The case needs a policy change during an open edit.
status: wont-fix
---

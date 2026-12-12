---
id: RR-Z6CKN4
type: review-response
title: Read-only editor still writable through toolbar and menus
finding: ProseMirror editable:false does not stop toolbar, picker, link dialog and task checkbox commands from changing the body.
severity: critical
resolution: The edit form no longer mounts the editor when the body is read-only. It renders the body as sanitized markdown instead. MilkdownEditor is unchanged.
status: addressed
---

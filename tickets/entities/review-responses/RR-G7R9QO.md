---
id: RR-G7R9QO
type: review-response
title: Wrong error in check-then-rename
finding: Any Lstat error became "app.yaml already exists".
severity: minor
resolution: Only a found file gives errConfigExists; other errors pass through.
status: addressed
---

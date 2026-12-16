---
id: RR-IHEV7W
type: review-response
title: Rename could overwrite app.yaml
finding: os.Rename replaces an existing app.yaml if one appears after the check.
severity: minor
resolution: renamex_np RENAME_EXCL on macOS and renameat2 RENAME_NOREPLACE on Linux.
status: addressed
---

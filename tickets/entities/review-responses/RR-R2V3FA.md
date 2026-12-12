---
id: RR-R2V3FA
type: review-response
title: Read-only logic inline in template
finding: isEdit && !isBodyWritable(fieldAffordances) was written inline.
severity: minor
resolution: Added the bodyReadonly computed with a doc comment.
status: addressed
---

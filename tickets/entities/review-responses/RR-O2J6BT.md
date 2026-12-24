---
id: RR-O2J6BT
type: review-response
title: Typed text was not protected while the form loaded
finding: The form became unsaved only after templates and defaults arrived.
severity: minor
resolution: The form counts typed text as unsaved before its first request. A unit test covers it.
status: addressed
---

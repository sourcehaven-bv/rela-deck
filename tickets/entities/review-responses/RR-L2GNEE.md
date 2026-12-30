---
id: RR-L2GNEE
type: review-response
title: Cancel queued events before visibility flush
finding: An earlier deferred refresh can run before a newer event finishes debouncing
severity: significant
resolution: Cancel on event arrival and on route or world changes. Cover zero jitter on resume.
status: addressed
---

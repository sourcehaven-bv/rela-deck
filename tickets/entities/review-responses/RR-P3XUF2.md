---
id: RR-P3XUF2
type: review-response
title: Overlap CSS rule uncommitted and untested
finding: The .page-view__intro ~ * rule was uncommitted and has no test.
severity: significant
resolution: Committed in 33c95bc9. Verified by hand in a running rela-deck; happy-dom does not lay out CSS, so a unit test cannot catch the overlap.
status: addressed
---

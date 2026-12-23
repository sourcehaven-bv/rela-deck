---
id: RR-F3PKV7
type: review-response
title: A first load is stopped in a hidden tab and on a retry
finding: >-
  invalidateWhenVisible looks at the hidden tab before it looks for a first load, and does not count a retry after an error as a first load.
severity: significant
status: addressed
resolution: >-
  It looks for a first load first, and counts every load without data. Tests in visibleRefetch.test.ts.
---

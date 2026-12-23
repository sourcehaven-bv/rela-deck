---
id: RR-F4PKV7
type: review-response
title: The browser tests look for a removed attribute
finding: >-
  The page object opens a multi-select by aria-haspopup, which the control no longer has.
severity: significant
status: addressed
resolution: >-
  It uses aria-expanded.
---

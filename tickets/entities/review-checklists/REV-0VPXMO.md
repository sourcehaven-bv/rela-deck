---
id: REV-0VPXMO
type: review-checklist
title: 'Review: Coalesce hidden detail refreshes until the tab becomes visible'
started: "2026-12-30"
completed: "2026-12-30"
status: done
---

## Automated Checks
- [x] Vitest detail events and related suites. Frontend type check. ESLint reported warnings only.
## Manual Review
- [x] Both reviewers identified the visibility flush race. The regression test now covers the zero jitter case.

---
id: REV-TBRVSD
type: review-checklist
title: 'Review: Plain search, filter and sort toolbar with one Filter button'
started: "2026-12-23"
completed: "2026-12-23"
status: done
---

<!-- @managed: agent-workflow v1 -->

## Automated Checks

- [x] All tests pass: Go, 7,645 frontend and 775 component tests. Of the 624
      browser tests, 608 pass, 13 are skipped and 3 fail now and then on a busy
      computer. On repeat they fail as often on the version before the review
      fixes, or not at all.
- [x] Lint clean (`just lint`, 0 issues)
- [x] ~~Comment lint gate clean~~ (N/A: this repo has no `comment-lint`; `just
      comment-body` passes)
- [x] ~~Coverage maintained~~ (N/A: this repo has no `coverage-check`)

## Code Review

- [x] Reviewed by the cranky-code-reviewer agent, together with the other
      tickets of this branch
- [x] All critical review-responses addressed
- [x] All significant review-responses addressed
- [x] Self-reviewed the diff for unrelated changes

**Review Responses:** RR-F1PKV7, RR-F4PKV7

## Acceptance Verification

- [x] Each acceptance criterion checked; the list says how

**Acceptance Status:**

1. PASS: the order measured in a browser on a list; the other views read in the
   code, no automated test of the order.
2. PASS: SearchBox.test.ts.
3. PASS: measured in a browser.
4. PASS: e2e list.spec.ts.
5. PASS: FilterBar.menu.test.ts.
6. PASS: measured in a browser at 375 pixels with search open.

## Documentation (enhancements only)

- [x] Docs-checklist created and linked via `has-docs`
- [x] User-facing documentation updated, where a setting changed
- [x] Docs-checklist marked as done

**Docs Checklist:** DOCS-TBRVSD

## Final Checks

- [x] Commit message explains the change
- [x] No TODOs or FIXMEs left unaddressed
- [x] Ready for another developer to use

---
id: REV-V6RVRC
type: review-checklist
title: 'Review: Quieter tables, links and notes'
started: "2026-12-23"
completed: "2026-12-23"
status: done
---

<!-- @managed: agent-workflow v1 -->

## Automated Checks

- [x] All tests pass: Go, 7,645 frontend and 775 component tests. Of the 624
      browser tests, 3 failed once under load; 2 pass on repeat, and the third
      (`detail-panel.spec.ts`, keyboard cursor) fails as often on the version
      before the review fixes.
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

**Review Responses:** none for this ticket

## Acceptance Verification

- [x] Each acceptance criterion checked; the list says how

**Acceptance Status:**

1. PASS: text measured in a browser in both themes on a table, a board and an
   entity page.
2. PASS: read in the code, no automated test.

## Documentation (enhancements only)

- [x] Docs-checklist created and linked via `has-docs`
- [x] User-facing documentation updated, where a setting changed
- [x] Docs-checklist marked as done

**Docs Checklist:** DOCS-V6RVRC

## Final Checks

- [x] Commit message explains the change
- [x] No TODOs or FIXMEs left unaddressed
- [x] Ready for another developer to use

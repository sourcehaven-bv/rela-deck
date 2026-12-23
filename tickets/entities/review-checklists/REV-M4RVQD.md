---
id: REV-M4RVQD
type: review-checklist
title: 'Review: Lay out a board card as labeled rows with a footer'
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

**Review Responses:** RR-F5PKV7

## Acceptance Verification

- [x] Each acceptance criterion checked; the list says how

**Acceptance Status:**

1. PASS: KanbanView.test.ts.
2. PASS: KanbanView.cardLayout.test.ts.
3. PASS: KanbanView.cardLayout.test.ts.
4. PASS: format.test.ts.
5. PASS: read in the code, no automated test.
6. PASS: KanbanView.cardLayout.test.ts.
7. PASS: card_test.go and config_route_test.go.

## Documentation (enhancements only)

- [x] Docs-checklist created and linked via `has-docs`
- [x] User-facing documentation updated, where a setting changed
- [x] Docs-checklist marked as done

**Docs Checklist:** DOCS-M4RVQD

## Final Checks

- [x] Commit message explains the change
- [x] No TODOs or FIXMEs left unaddressed
- [x] Ready for another developer to use

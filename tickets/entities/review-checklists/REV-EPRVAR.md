---
id: REV-EPRVAR
type: review-checklist
title: 'Review: Entity page with one column, an icon bar and no change list'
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

**Review Responses:** none for this ticket

## Acceptance Verification

- [x] Each acceptance criterion checked; the list says how

**Acceptance Status:**

1. PASS: measured in a browser: labels start at one position with one width, and
   nothing overflows at 375 pixels.
2. PASS: measured in a browser: `h2` of weight 400; EntityDetail.iconBar.test.ts
   for the hidden heading.
3. PASS: EntityDetail.iconBar.test.ts.
4. PASS: P, N and part of the menu in EntityDetail.iconBar.test.ts; E measured in a
   browser; Delete and the rest of the menu read in the code.
5. PASS: accessible names measured in a browser in English; Dutch read in the
   code, no automated test.
6. PASS: EntityDetail.iconBar.test.ts.
7. PASS: EntityDetail.iconBar.test.ts.
8. PASS: useCollapseTarget.test.ts and EntityDetail.iconBar.test.ts.
9. PASS: measured in a browser: no block on an entity page; the side panel read
   in the code, no automated test.
10. PASS: uiconfig_test.go.
11. PASS: CommentsPanel.test.ts.

## Documentation (enhancements only)

- [x] Docs-checklist created and linked via `has-docs`
- [x] User-facing documentation updated, where a setting changed
- [x] Docs-checklist marked as done

**Docs Checklist:** DOCS-EPRVAR

## Final Checks

- [x] Commit message explains the change
- [x] No TODOs or FIXMEs left unaddressed
- [x] Ready for another developer to use

---
id: REV-7LRVSG
type: review-checklist
title: 'Review: Show only listed groups, name the add control and scale text'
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

1. PASS: useListGrouping.test.ts and EntityList.grouping.test.ts.
2. PASS: useListGrouping.test.ts.
3. PASS: uiconfig_test.go.
4. PASS: fontScale.test.ts.
5. PASS: at rest measured in a browser: no border and no background; hover and
   focus read in the code, no automated test.
6. PASS: e2e shortcut-hints.spec.ts and page-tabs for Edit and Cancel; other
   buttons read in the code.
7. PASS: measured in a browser: no checkbox in the table; the keyboard in
   EntityList.grouping.test.ts; plain links read in the code.
8. PASS: wrapperWidgets.test.ts and the DrawnOptions story.

## Documentation (enhancements only)

- [x] Docs-checklist created and linked via `has-docs`
- [x] User-facing documentation updated, where a setting changed
- [x] Docs-checklist marked as done

**Docs Checklist:** DOCS-7LRVSG

## Final Checks

- [x] Commit message explains the change
- [x] No TODOs or FIXMEs left unaddressed
- [x] Ready for another developer to use

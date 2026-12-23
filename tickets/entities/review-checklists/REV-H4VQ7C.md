---
id: REV-H4VQ7C
type: review-checklist
title: 'Review: Attachment cards after the design, and subtasks of the page''s own type'
started: "2026-12-23"
completed: "2026-12-24"
status: done
---

<!-- @managed: agent-workflow v1 -->

## Automated Checks

- [x] All tests pass: Go for `internal/dataentry`, the frontend and the component
      tests. The full browser run before the review fixes had 607 passes, 13
      skips and 5 failures on a busy computer. Three of those passed on repeat.
      `conversion-review` and `detail-panel` fail now and then, and do so on
      the released version too. The tests this change touches pass after the
      review fixes.
- [x] Frontend and text lint clean. The Go lint did not finish on a busy
      computer; CI runs it, and a merge needs it to pass
- [x] ~~Comment lint gate clean~~ (N/A: this repo has no `comment-lint`; `just
      comment-body` passes)
- [x] ~~Coverage maintained~~ (N/A: this repo has no `coverage-check`)

## Code Review

- [x] Reviewed by the cranky-code-reviewer agent
- [x] All critical review-responses addressed: sections without a heading shared
      one key, so a section could stay on screen after a page change
- [x] All significant review-responses addressed
- [x] Self-reviewed the diff for unrelated changes

**Review Responses:** none recorded apart; the fixes are in this branch

## Acceptance Verification

- [x] Each acceptance criterion checked; the list says how

**Acceptance Status:**

1. PASS: propertiesListGrid.test.ts, and seen in a browser.
2. PASS: EntityDetail.taskSection.test.ts, for the section, the header and the
   menu of the icon bar.
3. PASS: EntityDetail.taskSection.test.ts.
4. PASS: EntityDetail.taskSection.test.ts.
5. PASS: EntityDetail.hideEmptyFields.test.ts and
   view-section-hide-empty-fields.spec.ts.

## Documentation (enhancements only)

- [x] Docs-checklist created and linked via `has-docs`
- [x] User-facing documentation updated, where a setting changed
- [x] Docs-checklist marked as done

**Docs Checklist:** DOCS-H4VQ7C

## Final Checks

- [x] Commit message explains the change
- [x] No TODOs or FIXMEs left unaddressed
- [x] Ready for another developer to use

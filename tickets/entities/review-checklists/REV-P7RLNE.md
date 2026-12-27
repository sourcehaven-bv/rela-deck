---
id: REV-P7RLNE
type: review-checklist
title: 'Review: Show the parent of an entity as a line above its title'
started: "2026-12-24"
completed: "2026-12-24"
status: done
---

<!-- @managed: agent-workflow v1 -->

## Automated Checks

- [x] All tests pass: Go for `internal/dataentry` and the frontend tests of the
      entity page. CI runs the full browser suite, and a merge needs it to pass
- [x] Frontend and text lint clean. CI runs the Go lint, and a merge needs it to
      pass
- [x] ~~Comment lint gate clean~~ (N/A: this repo has no `comment-lint`; `just
      comment-body` passes)
- [x] ~~Coverage maintained~~ (N/A: this repo has no `coverage-check`)

## Code Review

- [x] Reviewed by the cranky-code-reviewer agent
- [x] ~~All critical review-responses addressed~~ (N/A: none found)
- [x] All significant review-responses addressed: a table with the same source
      also disappeared, and the attachments icon could point at a hidden field
- [x] Self-reviewed the diff for unrelated changes

**Review Responses:** none recorded apart; the fixes are in this branch

## Acceptance Verification

- [x] Each acceptance criterion checked; the list says how

**Acceptance Status:**

1. PASS: EntityDetail.parentLine.test.ts, and seen in a browser.
2. PASS: EntityDetail.parentLine.test.ts.
3. PASS: EntityDetail.parentLine.test.ts.
4. PASS: EntityDetail.parentLine.test.ts, and a browser test against a server in
   the configuration that uses the setting.
5. PASS: EntityDetail.parentLine.test.ts and TestConfigRoute_DeckParentLine.

## Documentation (enhancements only)

- [x] Docs-checklist created and linked via `has-docs`
- [x] User-facing documentation updated
- [x] Docs-checklist marked as done

**Docs Checklist:** DOCS-P7RLNE

## Final Checks

- [x] Commit message explains the change
- [x] No TODOs or FIXMEs left unaddressed
- [x] Ready for another developer to use

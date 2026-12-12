---
id: REV-WAQJG5
type: review-checklist
title: 'Review: Body editor read-only when a fields grant keeps the body read-only'
started: "2026-12-12"
completed: "2026-12-12"
status: done
---

<!-- @managed: agent-workflow v1 -->

## Automated Checks

- [x] All tests pass (`just test`): vitest 508 files, 7247 tests pass
- [x] Lint clean (`just lint`): eslint 0 errors on changed files, vue-tsc clean, prettier clean
- [x] Comment lint gate clean (`just comment-lint`): `npm run lint:comments` passes
- [x] ~~Coverage maintained (`just coverage-check`)~~ (N/A: the frontend has no coverage gate)

## Code Review

- [x] Run `/code-review` command (invokes cranky-code-reviewer agent)
- [x] All critical review-responses addressed
- [x] All significant review-responses addressed
- [x] Self-reviewed the diff for unrelated changes (one prettier reflow of useStagedFiles in DynamicForm.vue)

**Review Responses:** RR-7HPDCW, RR-A3DP7I, RR-F6HFQ9, RR-H4Q233, RR-OTBFPO,
RR-R2V3FA, RR-T8G7JH, RR-XIU97V, RR-Z6CKN4

## Acceptance Verification

- [x] Each acceptance criterion tested (reference planning checklist)
- [x] Test evidence documented in implementation checklist

**Acceptance Status:**

- Entity page offers no body edit when `_fields._content.writable` is false: PASS (browser check as carol; EntityDetail.accept.test.ts).
- Checkboxes inert and suggestion accept refused on a read-only body: PASS (EntityDetail.accept.test.ts, fails without the fix).
- Edit form shows the body without an editor: PASS (DynamicForm.bodyreadonly.test.ts).
- Writable body unchanged: PASS (same tests, writable cases).

## Documentation (enhancements only)

- [x] Docs-checklist created and linked via `has-docs`
- [x] ~~User-facing documentation updated~~ (N/A: covered by the rela ACL guide)
- [x] Docs-checklist marked as done

**Docs Checklist:** DOCS-5SOMHL

## Final Checks

- [x] Commit message explains the why, not just what
- [x] No TODOs or FIXMEs left unaddressed
- [x] Ready for another developer to use

## Pull Request

- [x] Run `/pr` command to create PR and monitor CI (done after this checklist)

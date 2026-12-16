---
id: IMPL-3P2UTD
type: implementation-checklist
title: 'Implementation: Hide empty fields in a properties section'
started: "2026-12-16"
status: done
---

<!-- @managed: agent-workflow v1 -->

## Development

- [x] Unit tests written for new code
- [x] Integration tests written (test full flow, not just units)
- [x] Happy path implemented
- [x] Edge cases from planning handled
- [x] Error handling in place (errors surfaced, not swallowed)

## Test Quality

- [x] Using fixture builders or factories for test data
- [x] No hardcoded values in assertions when object is in scope
- [x] Only specifying values that matter for the test
- [x] Interpolated values constructed from objects, not hardcoded
- [x] Property comparisons use original object, not hardcoded strings

## Manual Verification

- [x] Feature manually tested end-to-end
- [x] Each acceptance criterion verified with test scenario from planning
- [x] Edge cases manually verified

**Verification Evidence:**
- Unit: `emptyFields.test.ts` (empty rules, redacted = unset, file, relation,
  comments, required), `useEmptyFieldHiding.test.ts` (kept set, toggle,
  edits, comments, repeated field), `useShowEmptyFields.test.ts`,
  `EmptyFieldsToggle.test.ts`, `SectionEditForm.test.ts` (hidden rows,
  autosave merge, onFieldEdited), `EntityDetail.hideEmptyFields.test.ts`
  (rendered rows, routing on the full list). Full suite: 516 files pass.
- e2e `view-section-hide-empty-fields.spec.ts` against rela-deck built with
  the rela branch: hide, toggle, reload, clear in place, edit form. Passes,
  together with `view-section-render-mode` and `view-section-permission`.

## Quality

- [x] Code follows project patterns (check similar code)
- [x] Checked for DRY opportunities — repeated literals, expressions, or
patterns extracted to a helper / constant / type where it sharpens the contract
(don't extract for its own sake; AGENTS.md "three similar lines is better than a
premature abstraction" still holds)
- [x] No security issues introduced
- [x] No silent failures (errors logged AND returned)
- [x] No debug code left behind

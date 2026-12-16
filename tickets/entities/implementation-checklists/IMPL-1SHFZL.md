---
id: IMPL-1SHFZL
type: implementation-checklist
title: 'Implementation: Create menu: stay on the page after a create (spaces[].after_create)'
started: "2026-12-16"
completed: "2026-12-16"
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

**Verification Evidence:** Playwright `space-create-stay.spec.ts` (AC1: the URL
stays on /s/work/list/tasks, the new row shows, the toast Open goes to
/entity/task/<id>) passed with `space-create-page-link.spec.ts` and
`spaces.spec.ts` (AC2), 12 of 12, against rela PR 540 through go.work. Vitest:
SpaceCreateMenu.test.ts (AC1, AC3, AC7, no title, choice fixed at open),
Sidebar.groupAdd.test.ts (AC6), space.test.ts (an unknown value is open). Full
suite 7291 passed before the review fixes; the touched files pass after them.
AC4 and AC5 are tested in rela PR 540.

## Quality

- [x] Code follows project patterns (check similar code)
- [x] Checked for DRY opportunities — repeated literals, expressions, or
patterns extracted to a helper / constant / type where it sharpens the contract
(don't extract for its own sake; AGENTS.md "three similar lines is better than a
premature abstraction" still holds)
- [x] No security issues introduced
- [x] No silent failures (errors logged AND returned)
- [x] No debug code left behind

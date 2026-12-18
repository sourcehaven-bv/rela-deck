---
id: IMPL-PGHWXZ
type: implementation-checklist
title: 'Implementation: Body editor read-only when a fields grant keeps the body read-only'
started: "2026-12-12"
completed: "2026-12-12"
status: done
---

<!-- @managed: agent-workflow v1 -->

## Development

- [x] Unit tests written for new code
- [x] Integration tests written (test full flow, not just units)
- [x] Happy path implemented
- [x] Edge cases from planning handled
- [x] Error handling in place (errors surfaced, not swallowed)

Tests: `isBodyWritable` unit tests in `frontend/src/utils/affordances.test.ts`;
EntityDetail and DynamicForm suites (32 files, 342 tests) pass; vue-tsc and
eslint clean (warnings pre-existing).

## Test Quality

- [x] ~~Using fixture builders or factories for test data~~ (N/A: pure function tests with literal verdict maps)
- [x] No hardcoded values in assertions when object is in scope
- [x] Only specifying values that matter for the test
- [x] Interpolated values constructed from objects, not hardcoded
- [x] Property comparisons use original object, not hardcoded strings

## Manual Verification

- [x] Feature manually tested end-to-end
- [x] Each acceptance criterion verified with test scenario from planning
- [x] Edge cases manually verified

**Verification Evidence:** rela-deck built against the rela branch for
TKT-263EZCV (go.work), run on a scratch project with `document` faces
concept/vastgesteld. As `carol` (role limited to `signed_pdf` on vastgesteld)
the entity page of DOC-001@vastgesteld shows the body with no edit affordance;
clicking it opens no editor (no contenteditable element). As `alice` (no
`fields:` block) the same page shows the body edit pencil. For a read-only body,
the edit form renders sanitized markdown and mounts no editor.

## Quality

- [x] Code follows project patterns (check similar code)
- [x] Checked for DRY opportunities — repeated literals, expressions, or
patterns extracted to a helper / constant / type where it sharpens the contract
(don't extract for its own sake; AGENTS.md "three similar lines is better than a
premature abstraction" still holds)
- [x] No security issues introduced
- [x] No silent failures (errors logged AND returned)
- [x] No debug code left behind

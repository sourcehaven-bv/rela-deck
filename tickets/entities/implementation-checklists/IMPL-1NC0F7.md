---
id: IMPL-1NC0F7
type: implementation-checklist
title: 'Implementation: Show and change an incoming relation among an entity''s fields'
started: "2026-12-22"
completed: "2026-12-22"
status: done
---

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

- [x] ~~Feature manually tested end-to-end~~ (N/A: the e2e spec drives the built
server in a browser; nobody looked at the page by hand)
- [x] Each acceptance criterion verified with test scenario from planning
- [x] ~~Edge cases manually verified~~ (N/A: covered by unit tests)

**Verification Evidence:**
- Rights, maximum, replace, refusal, double pick, keyboard, no inverse:
`InlineRelationValue.incoming.test.ts` and `incomingRelation.test.ts`.
- Rights from the wire, absent ones included: `sectionEditFields.test.ts`.
- Empty fields and direction: `emptyFields.test.ts`, `formFields.test.ts`.
- What the page passes to the field, comment buttons and the reload after a full
relation: `SectionEditForm.test.ts` and `EntityDetail.relationField.test.ts`.
- Texts for a full relation: `errors.test.ts`, `formErrorMessage.test.ts` and
`DynamicForm.refusal.test.ts`.
- A user with and one without the right, against rela with TKT-ROK3IMR:
`view-incoming-relation-field.spec.ts`.

## Quality

- [x] Code follows project patterns (check similar code)
- [x] Checked for DRY opportunities
- [x] No security issues introduced
- [x] No silent failures (errors logged AND returned)
- [x] No debug code left behind

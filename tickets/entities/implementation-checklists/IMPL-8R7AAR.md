---
id: IMPL-8R7AAR
type: implementation-checklist
title: 'Implementation: Configure: edit an entity type''s notice'
started: "2026-12-13"
completed: "2026-12-13"
status: done
---

<!-- @managed: agent-workflow v1 -->

## Development

- [x] Unit tests written for new code
- [x] ~~Integration tests written~~ (N/A: the save path is unchanged and covered by e2e configure.spec.ts; checked by hand below)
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
- [x] ~~Each acceptance criterion verified by hand~~ (N/A: criterion 1 and trimming by hand; the length limit, emoji cleaning and inherited placeholder by unit test only)
- [x] ~~Edge cases manually verified~~ (N/A: unit tests)

**Verification Evidence:** In a running rela-deck with config editing on, typed
a notice with a trailing space. It was trimmed, Review listed it as "Notice",
Save wrote it to schema.yaml, and the edit form showed it. The emoji cleaning
and the placeholder were added after this run.

## Quality

- [x] Code follows project patterns (check similar code)
- [x] Checked for DRY opportunities — repeated literals, expressions, or
patterns extracted to a helper / constant / type where it sharpens the contract
(don't extract for its own sake; AGENTS.md "three similar lines is better than a
premature abstraction" still holds)
- [x] No security issues introduced
- [x] No silent failures (errors logged AND returned)
- [x] No debug code left behind

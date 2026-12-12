---
id: IMPL-OZN2IF
type: implementation-checklist
title: 'Implementation: Render entity type notice and page header'
started: "2026-12-12"
completed: "2026-12-12"
status: done
---

<!-- @managed: agent-workflow v1 -->

## Development

- [x] Unit tests written for new code
- [x] ~~Integration tests written~~ (N/A: rendering only; component tests mount the real views)
- [x] Happy path implemented
- [x] Edge cases from planning handled
- [x] ~~Error handling in place~~ (N/A: no new error paths; absent values render nothing)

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

**Verification Evidence:** Ran bin/rela-deck on a copy of rela's data-entry
prototype with a ticket `notice:` containing `<b>` and two pages with `header:`.
Checked: list page header below the title (found and fixed the table's pull-up
margin covering it); the detail panel shows the notice below the title with
`<b>` as text; the ticket entity page shows the notice, then the header, with no
second notice in the detail tab; the edit form shows the notice below its title.

## Quality

- [x] Code follows project patterns (check similar code)
- [x] Checked for DRY opportunities — repeated literals, expressions, or
patterns extracted to a helper / constant / type where it sharpens the contract
(don't extract for its own sake; AGENTS.md "three similar lines is better than a
premature abstraction" still holds)
- [x] No security issues introduced
- [x] ~~No silent failures~~ (N/A: no error paths)
- [x] No debug code left behind

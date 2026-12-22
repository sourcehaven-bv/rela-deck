---
id: PLAN-445SGR
type: planning-checklist
title: 'Planning: Display settings and dashboard checklists'
started: "2026-12-22"
completed: "2026-12-22"
status: done
---

## Understanding

- [x] Problem/requirements clearly understood
- [x] Scope defined (what's in/out documented below)
- [x] Acceptance criteria documented with specific test scenarios

**Scope:** in and out are in the ticket.

**Acceptance Criteria:** in the ticket; the test per criterion is under Test
Plan.

## Research

- [x] ~~For larger features: run `/research`~~ (N/A: settings on existing pages)
- [x] Searched for existing libraries that solve this problem
- [x] Checked codebase for similar patterns or reusable code
- [x] ~~Looked for reference implementations in other projects~~ (N/A)
- [x] Reviewed relevant rela concepts for prior art

**Existing Solutions:** `ui.deck.quick_entry` and `about` for the keys,
`toggleCell.ts` for a checkbox over a property, `useBulkDelete` for the Undo
toast, `RlCheckbox` and `RlStatusRegion`.

## Approach

- [x] Technical approach chosen and documented
- [x] Approach builds on existing patterns (not reinventing)
- [x] Alternatives considered (document why rejected)
- [x] Dependencies identified (packages, APIs, types)

**Technical Approach:** `internal/dataentry/uiconfig` decodes and checks the
keys. `configRoute` serves them as `deck` around the unchanged v1 config, so
rela needs no change. The schema store holds them; each view reads its own key.
`useChecklist` reads the card's list for permissions and versions and writes
with a guarded PATCH.

rela's validator sees neither the dashboard cards nor the schema through `pkg/`.
The checks of a checklist's card, property, value and date therefore run when
`/_config` is served: a misfit is logged and the card stays a table.

**Alternatives rejected:** a change to rela's config types (a release of rela
for each display setting); a separate tick endpoint (a second write path).

## Security Considerations

- [x] Input sources identified (user input, config, external APIs)
- [x] Input validation approach defined (allowlist preferred over blocklist)
- [x] Security-sensitive operations identified (file access, auth, crypto)
- [x] Error handling doesn't leak sensitive information

See the ticket's threat model.

## Test Plan

- [x] Test scenarios documented for each acceptance criterion
- [x] Edge cases identified and documented
- [x] Negative test cases defined (invalid input, error conditions)
- [x] Integration test approach defined (not just unit tests)

**Test Scenarios:** Go table tests for the keys and `/_config`; unit tests per
view; `e2e/tests/deck-settings.spec.ts` for the flow and the layout.

**Edge Cases:** a row that was done at load, a row the list no longer returns, a
second click during a save, a state machine without a way back, a long title at
phone width, a validation result that arrives after the user left.

**Negative Tests:** every refused key and value; a refused tick; a failed
permission read; a failed validation check.

## Risk Assessment

- [x] Technical risks assessed with mitigations
- [x] Security risks assessed (see Security Considerations)
- [x] Effort estimated (xs/s/m/l/xl)

**Risks:** an older rela-deck refuses the new keys, so it must be deployed
before the configuration that uses them.

## Documentation Planning

- [x] User-facing docs identified (skip if internal refactor)
- [x] Docs-checklist will be created when entering implementation

**Documentation Impact:** README.md, "Display settings".

## Design Review

- [x] Run `/design-review` before starting implementation: the design and its threat model were reviewed on 2026-12-22 in atlas, `docs/figma-afstemming.md`
- [x] All critical/significant findings addressed in plan

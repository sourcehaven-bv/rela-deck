---
id: PLAN-1NC0F7
type: planning-checklist
title: 'Planning: Show and change an incoming relation among an entity''s fields'
started: "2026-12-22"
completed: "2026-12-22"
status: done
---

## Understanding

- [x] Problem/requirements clearly understood
- [x] Scope defined (what's in/out documented below)
- [x] Acceptance criteria documented with specific test scenarios

**Scope and acceptance criteria:** in the ticket.

## Research

- [x] ~~For larger features: run `/research`~~ (N/A: an extension of an existing field)
- [x] ~~Searched for existing libraries that solve this problem~~ (N/A: no library applies)
- [x] Checked codebase for similar patterns or reusable code
- [x] ~~Looked for reference implementations in other projects~~ (N/A)
- [x] Reviewed relevant rela concepts for prior art

**Existing Solutions:** `InlineRelationValue` shows and changes an outgoing
relation field. `RelationPicker` writes incoming edges under the inverse name.

## Approach

- [x] Technical approach chosen and documented
- [x] Approach builds on existing patterns (not reinventing)
- [x] Alternatives considered (document why rejected)
- [x] Dependencies identified (packages, APIs, types)

**Technical Approach:** `InlineRelationValue` gets a direction and the two
rights. A pure function turns the rights, the maximum and the number of sources
into what the menu offers. The links stay visible beside the menu button.

**Alternatives rejected:** `RelationPicker` in the section (it saves with a
form); a second component (it would copy the candidates, the menu and the save).

**Dependencies:** rela with TKT-ROK3IMR. An older rela refuses
`direction: incoming` at startup. Configurations without it are unaffected.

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

**Test Scenarios:** unit tests for every combination of rights, the replace and
the refusal; an e2e case with a user with and one without the right.

**Edge Cases:** a full field, a relation from several types, an incoming and an
outgoing field of one relation in the same section.

**Negative Tests:** no rights on the wire, no inverse id, a refused write, a
second pick during a save.

## Risk Assessment

- [x] Technical risks assessed with mitigations
- [x] Security risks assessed (see Security Considerations)
- [x] Effort estimated (xs/s/m/l/xl)

**Risks:** the e2e case needs the new rela, so it fails until the pin moves.

## Documentation Planning

- [x] User-facing docs identified (skip if internal refactor)
- [x] Docs-checklist will be created when entering implementation

**Documentation Impact:** README.md. The configuration is in rela's data-entry
guide.

## Design Review

- [x] Run `/design-review` before starting implementation: the design and its threat model were reviewed on 2026-12-22 in atlas, `docs/figma-afstemming.md`
- [x] All critical/significant findings addressed in plan

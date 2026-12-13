---
id: PLAN-VAL6PB
type: planning-checklist
title: 'Planning: Configure: edit an entity type''s notice'
started: "2026-12-13"
completed: "2026-12-13"
status: done
---

<!-- @managed: agent-workflow v1 -->

## Understanding

- [x] Problem/requirements clearly understood
- [x] Scope defined (what's in/out documented below)
- [x] Acceptance criteria documented with specific test scenarios

**Scope:** In: a notice field on the Configure entity type screen. Out: a page's
`header:`, because rela locks `pages.**` in Configure.

**Acceptance Criteria:**
1. The field shows the stored notice, writes an edit to the draft, and removes the key when cleared (EntityTypeSettings.test.ts).
2. Text the server refuses for a reason the author cannot see is cleaned on leaving the field; a notice over 500 characters is marked (EntityTypeSettings.test.ts).
3. A type without its own notice shows the one it inherits as placeholder (models.test.ts).

## Research

- [x] ~~For larger features: run `/research`~~ (N/A: one field)
- [x] ~~Searched for existing libraries~~ (N/A: uses rela-components)
- [x] Checked codebase for similar patterns or reusable code
- [x] ~~Looked for reference implementations in other projects~~ (N/A: follows the fields beside it)
- [x] Reviewed relevant rela concepts for prior art

**Existing Solutions:** The other fields in EntityTypeSettings.vue.

## Approach

- [x] Technical approach chosen and documented
- [x] Approach builds on existing patterns (not reinventing)
- [x] Alternatives considered (document why rejected)
- [x] Dependencies identified (packages, APIs, types)

**Technical Approach:** An `RlTextField` bound to the draft through
`setting('notice', ...)`. Rejected: trimming on every key, because then no space
can be typed.

**Files to modify:** EntityTypeSettings.vue, configure/models.ts,
configure/changes.ts, the locale files.

## Security Considerations

- [x] Input sources identified (user input, config, external APIs)
- [x] Input validation approach defined (allowlist preferred over blocklist)
- [x] Security-sensitive operations identified (file access, auth, crypto)
- [x] Error handling doesn't leak sensitive information

**Input Sources & Validation:** Text from a principal who holds `config:edit`.
rela checks the permission, the key allowlist and the notice (length, outer
spaces, invisible characters) on save. The browser checks only help the author.

**Security-Sensitive Operations:** None new. The notice is shown as text, never
as HTML.

## Test Plan

- [x] Test scenarios documented for each acceptance criterion
- [x] Edge cases identified and documented
- [x] Negative test cases defined (invalid input, error conditions)
- [x] Integration test approach defined (not just unit tests)

**Test Scenarios:** See acceptance criteria, plus a save in a running server.

**Edge Cases:** Emoji count as one character each; an `extends` loop ends.

**Negative Tests:** 501 characters marks the field invalid.

## Risk Assessment

- [x] Technical risks assessed with mitigations
- [x] Security risks assessed (see Security Considerations)
- [x] Effort estimated (xs/s/m/l/xl)

**Risks:** Low. Effort: xs.

## Documentation Planning

- [x] User-facing docs identified (skip if internal refactor)
- [x] Docs-checklist will be created when entering implementation

**Documentation Impact:** None here; rela's GUIDE-schema documents the key.

## Design Review

- [x] ~~Run `/design-review` before starting implementation~~ (N/A: one field on an existing screen; the key and its validation were design-reviewed in rela TKT-STH1MTV)
- [x] ~~All critical/significant findings addressed in plan~~ (N/A: see above)

---
id: PLAN-KEGE1W
type: planning-checklist
title: 'Planning: Render entity type notice and page header'
started: "2026-12-12"
completed: "2026-12-12"
status: done
---

<!-- @managed: agent-workflow v1 -->

## Understanding

- [x] Problem/requirements clearly understood
- [x] Scope defined (what's in/out documented below)
- [x] Acceptance criteria documented with specific test scenarios

**Scope:** In: show the schema `notice:` of an entity type on the detail view
and the create and edit forms; show a page's `header:` below its title. Out:
editing either key in a Configure UI; the server side (done in rela
TKT-STH1MTV).

**Acceptance Criteria:**
1. A type with a notice shows it as plain text below the detail title (EntityDetail.typeNotice.test.ts).
2. Create and edit forms show it (DynamicForm.typeNotice.test.ts).
3. A page with `header:` shows the sanitized markdown below the title, after the type notice (PageView.test.ts).
4. No notice or header renders nothing (TypeNotice.test.ts, PageView.test.ts).

## Research

- [x] ~~For larger features: run `/research`~~ (N/A: small rendering change; design done in rela TKT-STH1MTV)
- [x] ~~Searched for existing libraries~~ (N/A: uses the repo's own components)
- [x] Checked codebase for similar patterns or reusable code
- [x] ~~Looked for reference implementations in other projects~~ (N/A: follows the face-notice banner)
- [x] Reviewed relevant rela concepts for prior art

**Research Doc:** N/A

**Existing Solutions:** WorldBanner styling for the face notice;
`renderMarkdown` for list headers.

## Approach

- [x] Technical approach chosen and documented
- [x] Approach builds on existing patterns (not reinventing)
- [x] Alternatives considered (document why rejected)
- [x] Dependencies identified (packages, APIs, types)

**Technical Approach:** A `TypeNotice` component renders the text with mustache
interpolation. EntityDetail and DynamicForm show it below the title. PageView
shows the anchor type's notice, then the header through `renderMarkdown`, and
hides the detail tab's own copy. Alternative rejected: moving the face-notice
banner below the title, which would change existing layout.

**Files to modify:** frontend/src/types/{schema,config}.ts,
components/common/TypeNotice.vue, components/entity/EntityDetail.vue,
components/forms/DynamicForm.vue, views/PageView.vue; go.mod bump.

## Security Considerations

- [x] Input sources identified (user input, config, external APIs)
- [x] Input validation approach defined (allowlist preferred over blocklist)
- [x] Security-sensitive operations identified (file access, auth, crypto)
- [x] Error handling doesn't leak sensitive information

**Input Sources & Validation:** Both values are operator config, served by
`/_schema` and the page config. rela rejects notices over 500 characters or with
control or invisible characters.

**Security-Sensitive Operations:** HTML output only. The notice is never v-html;
the header goes through the existing sanitizer.

## Test Plan

- [x] Test scenarios documented for each acceptance criterion
- [x] Edge cases identified and documented
- [x] Negative test cases defined (invalid input, error conditions)
- [x] ~~Integration test approach defined~~ (N/A: component tests cover the rendering; no new API)

**Test Scenarios:** See acceptance criteria.

**Edge Cases:** Absent or empty notice; HTML in a notice; header without notice;
entity page whose anchor is missing.

**Negative Tests:** `<b>` in a notice renders as text.

## Risk Assessment

- [x] Technical risks assessed with mitigations
- [x] Security risks assessed (see Security Considerations)
- [x] Effort estimated (xs/s/m/l/xl)

**Risks:** Duplicate notice on entity pages; mitigated by `hideTypeNotice` on
the detail tab. Effort: s.

## Documentation Planning

- [x] User-facing docs identified (skip if internal refactor)
- [x] ~~Docs-checklist will be created when entering implementation~~ (N/A: the keys are documented in rela's GUIDE-schema and GUIDE-data-entry)

**Documentation Impact:** N/A here; documented in rela.

## Design Review

- [x] Run `/design-review` before starting implementation
- [x] All critical/significant findings addressed in plan

**Design Review Findings:** Design reviewed in rela TKT-STH1MTV (PLAN-ODJL84D),
which covered client rendering as plain text and sanitized markdown.

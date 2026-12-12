---
id: PLAN-TU02DT
type: planning-checklist
title: 'Planning: Body editor read-only when a fields grant keeps the body read-only'
started: "2026-12-12"
completed: "2026-12-12"
status: done
---

<!-- @managed: agent-workflow v1 -->

## Understanding

- [x] Problem/requirements clearly understood
- [x] Scope defined (what's in/out documented below)
- [x] Acceptance criteria documented with specific test scenarios

**Scope:** In: the in-place body editor on the entity page (`EntityDetail.vue`)
and the body editor of an edit form (`DynamicForm.vue`). Out: create forms (the
server does not judge the body on create); the server-side check itself (rela
TKT-263EZCV).

**Acceptance Criteria:**
1. With `_fields._content.writable === false`, the entity page shows the body read-only (no in-place editing, no co-editing room).
2. With the same verdict, the edit form shows the body read-only.
3. Without a `_content` verdict, or with `writable: true`, nothing changes.

## Research

- [x] ~~For larger features: run `/research` to create a structured research doc~~ (N/A: small UI change)
- [x] ~~Searched for existing libraries that solve this problem~~ (N/A: uses existing affordance helpers)
- [x] Checked codebase for similar patterns or reusable code
- [x] ~~Looked for reference implementations in other projects~~ (N/A: small UI change)
- [x] Reviewed relevant rela concepts for prior art

**Research Doc:** N/A

**Existing Solutions:** `isFieldWritable` in `utils/affordances.ts` already
reads `_fields` verdicts; the title uses it the same way in `EntityDetail.vue`.

## Approach

- [x] Technical approach chosen and documented
- [x] Approach builds on existing patterns (not reinventing)
- [x] Alternatives considered (document why rejected)
- [x] Dependencies identified (packages, APIs, types)

**Technical Approach:** `CONTENT_FIELD` and `isBodyWritable(fields)` in
`utils/affordances.ts`. `canEditBody` in `EntityDetail.vue` also requires
`isBodyWritable`. `MilkdownEditor` gets a `readonly` prop folded into
ProseMirror's `editable`, re-read on change. `DynamicForm` passes `readonly` on
edit when the body is not writable. Alternative (hide the body editor) rejected:
the reader should still see the text.

**Files to modify:** frontend/src/utils/affordances.ts (+test),
components/entity/EntityDetail.vue, components/forms/DynamicForm.vue,
components/forms/milkdown/MilkdownEditor.vue.

## Security Considerations

- [x] Input sources identified (user input, config, external APIs)
- [x] Input validation approach defined (allowlist preferred over blocklist)
- [x] Security-sensitive operations identified (file access, auth, crypto)
- [x] Error handling doesn't leak sensitive information

**Input Sources & Validation:** `_fields` from the server only.
**Security-Sensitive Operations:** none; this is a UX hint, the server enforces
the rule.

## Test Plan

- [x] Test scenarios documented for each acceptance criterion
- [x] Edge cases identified and documented
- [x] Negative test cases defined (invalid input, error conditions)
- [x] Integration test approach defined (not just unit tests)

**Test Scenarios:** unit tests for `isBodyWritable` (no verdict, false, true,
other fields); existing EntityDetail and DynamicForm suites stay green; vue-tsc.
**Edge Cases:** missing `_fields`. **Negative Tests:** a read-only verdict on
another field leaves the body editable.

## Risk Assessment

- [x] Technical risks assessed with mitigations
- [x] Security risks assessed (see Security Considerations)
- [x] Effort estimated (xs/s/m/l/xl)

**Risks:** an older server never sends `_content`, so the editor stays editable
as before. Effort: s.

## Documentation Planning

- [x] User-facing docs identified (skip if internal refactor)
- [x] ~~Docs-checklist will be created when entering implementation~~ (N/A: the rule is documented in rela's ACL guides under TKT-263EZCV)

**Documentation Impact:** N/A here; rela GUIDE-acl-overview documents
`_content`.

## Design Review

- [x] ~~Run `/design-review` before starting implementation~~ (N/A: reviewed as part of rela TKT-263EZCV)
- [x] All critical/significant findings addressed in plan

**Design Review Findings:** none for the UI part.

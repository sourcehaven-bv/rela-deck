---
id: PLAN-XWY6GI
type: planning-checklist
title: 'Planning: Show copy guard refusals at the copy button'
started: "2026-12-12"
completed: "2026-12-12"
status: done
---

<!-- @managed: agent-workflow v1 -->

## Understanding

- [x] Problem/requirements clearly understood
- [x] Scope defined (what's in/out documented below)
- [x] Acceptance criteria documented with specific test scenarios

**Scope:**

In: showing a `copy_guard_failed` refusal at the copy button; the `checks` flag
on `CopyOffer`. Out: running rules before the click (the server does not, by
design), the rela pin bump.

**Acceptance Criteria:**
1. A refused copy opens a panel at the button listing each message (CopyMenu test; browser demo).
2. A refusal shows no toast; other errors still toast (EntityDetail test).
3. Escape closes the panel and clears the refusal (CopyMenu test).

## Research

- [x] ~~For larger features: run `/research`~~ (N/A: small UI change on an existing component)
- [x] Searched for existing libraries that solve this problem
- [x] Checked codebase for similar patterns or reusable code
- [x] ~~Looked for reference implementations in other projects~~ (N/A: reuses the in-repo RlPopover)
- [x] Reviewed relevant rela concepts for prior art

**Research Doc:** N/A

**Existing Solutions:** `RlPopover` (non-modal anchored panel, used by
FilterBar); `ApiError.validationErrors` already carries `errors[]`.

## Approach

- [x] Technical approach chosen and documented
- [x] Approach builds on existing patterns (not reinventing)
- [x] Alternatives considered (document why rejected)
- [x] Dependencies identified (packages, APIs, types)

**Technical Approach:** see the ticket's Design section. Alternative rejected: a
toast with all messages, which disappears and is not tied to the button.

**Files to modify:** CopyMenu.vue, EntityDetail.vue, types/entity.ts, i18n
en/nl, and their tests.

## Security Considerations

- [x] Input sources identified (user input, config, external APIs)
- [x] Input validation approach defined (allowlist preferred over blocklist)
- [x] Security-sensitive operations identified (file access, auth, crypto)
- [x] Error handling doesn't leak sensitive information

**Input Sources & Validation:** the server's 422 body. Messages render as
escaped text; a missing message is dropped.

**Security-Sensitive Operations:** none in the client; the server gates what
messages may name.

## Test Plan

- [x] Test scenarios documented for each acceptance criterion
- [x] Edge cases identified and documented
- [x] Negative test cases defined (invalid input, error conditions)
- [x] Integration test approach defined (not just unit tests)

**Test Scenarios:** as in the acceptance criteria.

**Edge Cases:** the reader navigates away before the refusal arrives (toast
naming the subject); a refusal with no messages (empty list).

**Negative Tests:** a non-guard error still toasts.

## Risk Assessment

- [x] Technical risks assessed with mitigations
- [x] Security risks assessed (see Security Considerations)
- [x] Effort estimated (xs/s/m/l/xl)

**Risks:** low; inert until the rela pin includes TKT-45B6U09.

## Documentation Planning

For enhancements: identify what documentation needs updating.

- [x] User-facing docs identified (skip if internal refactor)
- [x] Docs-checklist will be created when entering implementation

**Documentation Impact:** none in this repo; the 422 shape is documented in rela
docs/data-entry.md.

## Design Review

- [x] Design review: the rela TKT-45B6U09 review (go-architect, nine findings) covered the refusal shape and what messages may name; this change only renders it
- [x] All critical/significant findings addressed in plan

**Design Review Findings:** none for the UI; server findings are in rela.

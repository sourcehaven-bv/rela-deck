---
id: PLAN-OAJHIP
type: planning-checklist
title: 'Planning: Offer to rename the old config name stored in a project database'
started: "2026-12-16"
completed: "2026-12-16"
status: done
---

<!-- @managed: agent-workflow v1 -->

## Understanding

- [x] Problem/requirements clearly understood
- [x] Scope defined (what's in/out documented below)
- [x] Acceptance criteria documented with specific test scenarios

**Scope:** In: the desktop dialog and retry for a project whose database stores
the old config name, and the rela pin bump. Out: the rela API (rela PR 538).

**Acceptance Criteria:**
1. A document that stores only `data-entry.yaml` opens after the user agrees (TestLoadProject_OffersStoredConfigRename/yes).
2. On no, it stays refused with the old name in the message (…/no).
3. Before the menu exists, nothing is asked (…/at startup).

## Research

- [x] ~~For larger features: run `/research` to create a structured research doc~~ (N/A: small change)
- [x] ~~Searched for existing libraries that solve this problem~~ (N/A: one SQL statement)
- [x] Checked codebase for similar patterns or reusable code
- [x] ~~Looked for reference implementations in other projects~~ (N/A: follows the File > Project Database actions)
- [x] Reviewed relevant rela concepts for prior art

**Research Doc:** N/A

**Existing Solutions:** `offerConfigRename` for the file on disk;
`localbackend.RenameOldConfig` for the database.

## Approach

- [x] Technical approach chosen and documented
- [x] Approach builds on existing patterns (not reinventing)
- [x] Alternatives considered (document why rejected)
- [x] Dependencies identified (packages, APIs, types)

**Technical Approach:** In `loadProject`, when `OpenLocal` fails with
`IsOldConfigInDatabase`, `offerStoredConfigRename` asks with `confirmDialog`,
calls `RenameOldConfig` on yes, and the load opens again.

Rejected: checking the database before opening (needs its own open and lock; the
refusal already says which case it is).

**Files to modify:** `cmd/rela-desktop/main.go`, `configrename.go`, a new sqlite
test, `go.mod`.

## Security Considerations

- [x] Input sources identified (user input, config, external APIs)
- [x] Input validation approach defined (allowlist preferred over blocklist)
- [x] Security-sensitive operations identified (file access, auth, crypto)
- [x] Error handling doesn't leak sensitive information

**Input Sources & Validation:** the project path from the open action; the names
are rela's fixed pairs.

**Security-Sensitive Operations:** one stored row renamed after a native
confirm; see the ticket's threat model.

## Test Plan

- [x] Test scenarios documented for each acceptance criterion
- [x] Edge cases identified and documented
- [x] Negative test cases defined (invalid input, error conditions)
- [x] Integration test approach defined (not just unit tests)

**Test Scenarios:** See the acceptance criteria; the test opens a real document.

**Edge Cases:** no answer possible before the menu exists; the rename and retry
when the project was released before the open.

**Negative Tests:** no, at startup.

## Risk Assessment

- [x] Technical risks assessed with mitigations
- [x] Security risks assessed (see Security Considerations)
- [x] Effort estimated (xs/s/m/l/xl)

**Risks:** None beyond the reviewed ones. Effort: s.

## Documentation Planning

- [x] User-facing docs identified (skip if internal refactor)
- [x] Docs-checklist will be created when entering implementation

**Documentation Impact:** none here; rela's desktop guide describes the offer.

## Design Review

- [x] Run `/design-review` before starting implementation
- [x] All critical/significant findings addressed in plan

**Design Review Findings:** none; the design follows the reviewed file-rename
dialog and rela API

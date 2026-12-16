---
id: PLAN-U2K4SS
type: planning-checklist
title: 'Planning: Rename data-entry.yaml to app.yaml, and offer the rename on the desktop'
started: "2026-12-16"
completed: "2026-12-16"
status: done
---

<!-- @managed: agent-workflow v1 -->

## Understanding

- [x] Problem/requirements clearly understood
- [x] Scope defined (what's in/out documented below)
- [x] Acceptance criteria documented with specific test scenarios

**Scope:** In: the new config name in all of rela-deck (desktop, server,
frontend, e2e and contract fixtures, `tickets/`, docs), the new env var
`RELA_DEV_USER`, the rela pin at 83d669a1, and a desktop offer to rename
`data-entry.yaml` in a project folder. Out: `.rela` documents, whose config
lives in their database (needs a rela `pkg/` API), and old ticket bodies, which
record past work.

**Acceptance Criteria:**
1. rela-deck builds and its tests pass on the new pin (`go test ./...`).
2. Opening a folder project with only `data-entry.yaml` asks once; on Rename the file is renamed and the project opens (`TestLoadProject_OffersConfigRename`).
3. On Cancel, or before the app window runs, nothing changes and rela's error shows (same test).
4. The rename never replaces an `app.yaml` (`TestLoadProject_ConfigRenameNeverReplaces`, `TestRenameNoReplace`).

## Research

- [x] ~~For larger features: run `/research`~~ (N/A: small change)
- [x] ~~Searched for existing libraries~~ (N/A: `golang.org/x/sys/unix` exclusive rename is enough)
- [x] Checked codebase for similar patterns or reusable code
- [x] ~~Looked for reference implementations in other projects~~ (N/A: rela's own `rootfs.CheckRenamed` is the reference)
- [x] Reviewed relevant rela concepts for prior art

**Research Doc:** N/A

**Existing Solutions:** `confirmDialog` (cmd/rela-desktop/main.go) already asks
native questions that page script cannot answer; rela's `rootfs.CheckRenamed`
defines when a project counts as renamed; `localdir.IsProject` finds a project
folder.

## Approach

- [x] Technical approach chosen and documented
- [x] Approach builds on existing patterns (not reinventing)
- [x] Alternatives considered (document why rejected)
- [x] Dependencies identified (packages, APIs, types)

**Technical Approach:** Before `loadProject` releases the open project, find the
project folder at or above the chosen folder. If it has `data-entry.yaml` and no
`app.yaml`, ask in a native dialog. On yes, rename with
`renamex_np(RENAME_EXCL)` or `renameat2(RENAME_NOREPLACE)`, falling back to a
check and a rename where the file system lacks them.

Rejected: a prompt on the welcome page (several open paths treat a new status
string as an error, and the page is hidden while another project is open);
detecting rela's error text (not exported through `pkg/`).

**Files to modify:** `cmd/rela-desktop/{main,configrename,rename_*}.go` and
their tests; the renamed name in fixtures and docs.

## Security Considerations

- [x] Input sources identified (user input, config, external APIs)
- [x] Input validation approach defined (allowlist preferred over blocklist)
- [x] Security-sensitive operations identified (file access, auth, crypto)
- [x] Error handling doesn't leak sensitive information

**Input Sources & Validation:** The folder comes from the open dialog, recent
list, command line, Finder or the page's `LoadProject`. The paths are that
folder joined with two fixed names; the walk stops at the first project or
`.rela` folder.

**Security-Sensitive Operations:** One rename in a project folder, only after
the user clicks Rename in a native dialog that page script cannot click; Cancel
is the default. It never replaces a file. Errors name the folder the user chose.

## Test Plan

- [x] Test scenarios documented for each acceptance criterion
- [x] Edge cases identified and documented
- [x] Negative test cases defined (invalid input, error conditions)
- [x] Integration test approach defined (not just unit tests)

**Test Scenarios:** See the acceptance criteria. The load tests open real
projects through `relaapp.OpenLocal`.

**Edge Cases:** subfolder; a `data-entry.yaml` above the project; a stray
`.rela` folder; a file instead of a folder; a missing folder; a symlinked
config; a dangling `app.yaml` symlink; an `app.yaml` written while the dialog is
open.

**Negative Tests:** Cancel; startup before the window runs; an existing
`app.yaml`.

## Risk Assessment

- [x] Technical risks assessed with mitigations
- [x] Security risks assessed (see Security Considerations)
- [x] Effort estimated (xs/s/m/l/xl)

**Risks:** Users of `.rela` documents set up by an older desktop still see
rela's error; follow-up needed in rela. A shell that still sets
`RELA_DATAENTRY_USER` makes every project fail to open; noted in the PR. Effort:
m.

## Documentation Planning

- [x] User-facing docs identified (skip if internal refactor)
- [x] ~~Docs-checklist will be created when entering implementation~~ (N/A: the docs change is the rename itself, done in this ticket)

**Documentation Impact:** README.md and frontend docs use the new name.

## Design Review

- [x] Run `/design-review` before starting implementation
- [x] All critical/significant findings addressed in plan

**Design Review Findings:** see the review responses linked to TKT-94DNL1.

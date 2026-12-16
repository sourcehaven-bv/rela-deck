---
id: REV-LH0RSP
type: review-checklist
title: 'Review: Offer to rename the old config name stored in a project database'
started: "2026-12-16"
completed: "2026-12-16"
status: done
---

<!-- @managed: agent-workflow v1 -->

## Automated Checks

- [x] All tests pass (`just test`): `go test ./...` and the sqlite desktop tests pass
- [x] Lint clean (`just lint`): golangci-lint on cmd/rela-desktop, default and sqlite, 0 issues
- [x] Comment lint gate clean (`just comment-lint`): `just comment-body` passes
- [x] ~~Coverage maintained (`just coverage-check`)~~ (N/A: not run locally on an overloaded machine; CI enforces the floors)

## Code Review

- [x] Run `/code-review` command (invokes cranky-code-reviewer agent)
- [x] All critical review-responses addressed
- [x] All significant review-responses addressed
- [x] Self-reviewed the diff for unrelated changes

**Review Responses:** RR-R6JV06, RR-XQP1BL, RR-LDXNUF, RR-EIWLR5, RR-GSPJOZ,
RR-SB30RJ

## Acceptance Verification

- [x] Each acceptance criterion tested (reference planning checklist)
- [x] Test evidence documented in implementation checklist

**Acceptance Status:** 1, 2 and 3 PASS
(TestLoadProject_OffersStoredConfigRename).

## Documentation (enhancements only)

- [x] Docs-checklist created and linked via `has-docs`
- [x] User-facing documentation updated
- [x] Docs-checklist marked as done

**Docs Checklist:** DOCS-TGFZ1I

## Final Checks

- [x] Commit message explains the why, not just what
- [x] No TODOs or FIXMEs left unaddressed
- [x] Ready for another developer to use

## Pull Request

- [x] Run `/pr` command to create PR and monitor CI

---
id: REV-KO5VEI
type: review-checklist
title: 'Review: Display settings and dashboard checklists'
started: "2026-12-22"
completed: "2026-12-22"
status: done
---

<!-- @managed: agent-workflow v1 -->

## Automated Checks

- [x] All tests pass (`just test`), and the frontend unit suite
- [x] Lint clean with the CI version of golangci-lint (2.11.4). Version 2.13.2
reports six findings in `theme_logo_handler.go` and `theme_package_handler.go`;
develop has the same six
- [x] Comment lint gate clean (`go tool commentbody`, `npm run lint:comments`;
this repository has no `just comment-lint`)
- [x] ~~Coverage maintained (`just coverage-check`)~~ (N/A: this repository has
no such recipe)

**Comment findings.** `just comment-report` lists the advisory rules
(duplication, nil-contract, param-contract, restatement). They are not a merge
gate, but a finding your diff *introduces* should be fixed or suppressed — don't
grow the backlog.

Every rule is a heuristic over prose, so false positives are expected. To
suppress one, prefer the inline form on the declaration line, which travels with
the code and is reviewed in this diff:

```go
func f(p string) {} //commentlint:ignore param-contract  p is contained by Clone
```

Use `.commentlint.yml` (`ignore:` path globs, `allow-phrases:`) only when the
same prose recurs across many sites. A reason is required either way — an
unexplained suppression is a finding nobody can re-evaluate later.

## Code Review

- [x] ~~Run `/code-review` command~~ (N/A: an independent review was done
instead)
- [x] All critical review-responses addressed (none)
- [x] All significant review-responses addressed
- [x] Self-reviewed the diff for unrelated changes

**Review Responses:** the severities were set while recording the findings. The
same reviewer checked the fixes and found two more points: a refusal at start on
an unknown entity type could block a restart, and a header style applied to every
type. Both are fixed; those two fixes were not reviewed again.

- RR-CK4RWA: a refused tick reset the other rows. Fixed.
- RR-CK4FVB: the list read did not ask for field verdicts. Fixed.
- RR-CK4TKC: a row without a version token was written unconditionally. Fixed.
- RR-CK4EPD: `entity_page` applied to every entity type. Fixed.
- RR-CK4EFE: the empty fields toggle disappeared while the form lacked a field.
Fixed.

One more finding is an accepted limitation; see the ticket.

## Acceptance Verification

- [x] Each acceptance criterion tested (reference planning checklist)
- [x] Test evidence documented below and in the implementation checklist

**Acceptance Status:**

- Refused settings: PASS, `uiconfig_test.go`. An unknown entity type:
`startguard_test.go`, and the built binary exits with code 1.
- A checklist that does not fit stays a table: PASS, `config_route_test.go`.
- Tick, Undo and a refused tick: PASS, `DashboardChecklist.test.ts` and
`deck-settings.spec.ts`.
- Disabled box: PASS for `_fields` in `deck-settings.spec.ts` with an ACL, and
for a missing version token in `DashboardChecklist.test.ts`.
- Pages without settings look as before: PASS, 123 related e2e tests pass and 9
are skipped.

## Documentation (enhancements only)

Skip this section for bugs and internal refactors.

- [x] Docs-checklist created and linked via `has-docs`
- [x] User-facing documentation updated
- [x] Docs-checklist marked as done

**Docs Checklist:** DOCS-2H0ZHV

## Final Checks

- [x] ~~Commit message explains the why, not just what~~ (N/A: minimal messages;
the why is in the ticket)
- [x] No TODOs or FIXMEs left unaddressed
- [x] Ready for another developer to use

## Pull Request

- [x] Run `/pr` command to create PR and monitor CI

<!--
Deliberately NOT tracked here: the PR URL and whether CI passed.

Both post-date this checklist. `/pr` requires the ticket to be `done` and
validating clean before it opens the PR, and a `done` review-checklist may have
no unchecked items — so an item asking for the PR URL can only be satisfied by a
PR that does not exist yet. Checking it early would mean asserting "CI passed"
before CI ran, which turns the checklist from evidence into a formality.

GitHub records both authoritatively, and the branch and commit messages carry
the ticket ID, so the ticket-to-PR link is recoverable without duplicating it
here. See TKT-UFV01M. -->

---
id: REV-KQ6W5T
type: review-checklist
title: 'Review: Show copy guard refusals at the copy button'
started: "2026-12-12"
completed: "2026-12-12"
status: done
---

<!-- @managed: agent-workflow v1 -->

## Automated Checks

- [x] All tests pass: vitest for the changed components (100 tests); the full suite runs in CI
- [x] Lint clean: vue-tsc, eslint (no new warnings), prettier, lint:comments
- [x] ~~Comment lint gate clean~~ (N/A: no Go change; lint:comments passes)
- [x] ~~Coverage maintained~~ (N/A: the frontend has no coverage enforcement)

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

- [x] Code review run: cranky-code-reviewer
- [x] All critical review-responses addressed (none raised)
- [x] All significant review-responses addressed (RR-A9BRDU, RR-NFVAMB)
- [x] Self-reviewed the diff for unrelated changes

**Review Responses:** RR-A9BRDU, RR-NFVAMB, RR-B3BGFO, RR-EZX46D, RR-HV4HA6

## Acceptance Verification

- [x] Each acceptance criterion tested (reference planning checklist)
- [x] Test evidence documented in implementation checklist

**Acceptance Status:**

- PASS: a refused copy opens a panel at the button listing each message (CopyMenu test, browser demo).
- PASS: no toast for an anchored refusal; other errors and hidden-button cases toast (EntityDetail tests).
- PASS: Escape closes the panel and returns focus to the button (CopyMenu test).

## Documentation (enhancements only)

Skip this section for bugs and internal refactors.

- [x] Docs-checklist created and linked via `has-docs`
- [x] User-facing documentation updated
- [x] Docs-checklist marked as done

**Docs Checklist:** DOCS-R5CJ6S

## Final Checks

- [x] Commit message explains the why, not just what
- [x] No TODOs or FIXMEs left unaddressed
- [x] Ready for another developer to use

## Pull Request

- [x] PR opened with /pr; CI status is recorded on GitHub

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

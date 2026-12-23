---
id: REV-WTF066
type: review-checklist
title: 'Review: release archive check (BUG-TKQZE4)'
status: done
---

<!-- @managed: agent-workflow v1 -->

## Automated Checks

- [x] ~~All tests pass, lint, comment lint and coverage~~ (N/A: no code changes, only one step of `release.yml`)
- [x] The step passes on the three v26.12.1 linux/amd64 archives
- [x] The step fails when the binary is missing from an archive
- [x] With a slow `tar`, the old step fails and the new one passes

## Code Review

- [x] ~~Run `/code-review` command~~ (N/A: four lines in one CI step; the pull request has an independent review)
- [x] Self-reviewed the diff for unrelated changes

**Review Responses:** none

## Acceptance Verification

**Acceptance Status:** PASS for the step itself. The next release runs it for real.

## Final Checks

- [x] Commit message explains the why, not just what
- [x] No TODOs or FIXMEs left unaddressed
- [x] Ready for another developer to use

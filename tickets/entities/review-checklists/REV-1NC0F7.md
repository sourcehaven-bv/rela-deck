---
id: REV-1NC0F7
type: review-checklist
title: 'Review: Show and change an incoming relation among an entity''s fields'
started: "2026-12-22"
completed: "2026-12-22"
status: done
---

## Automated Checks

- [x] Unit tests, typecheck, lint and the affected e2e specs pass locally,
against a copy of the rela branch with TKT-ROK3IMR
- [x] ~~All checks pass in CI~~ (N/A: CI runs after this checklist is done. The
pin in `go.mod` must first move to a rela with TKT-ROK3IMR; the new e2e spec
fails before that)

## Code Review

- [x] Independent code review. Findings: RR-1NCSLW, RR-1NCOLD, RR-1NCTST,
RR-1NCTXT, RR-1NCFOC, RR-1NCARW and RR-1NCCMT, all addressed
- [x] Final review. Findings: RR-1NCBGL, RR-1NCKPT, RR-1NCVFL, RR-1NCFCE and
RR-1NCFRM, all addressed
- [x] Self-reviewed the diff for unrelated changes

## Documentation

- [x] Docs-checklist created and linked via `has-docs`
- [x] Docs-checklist marked as done

## Pull Request

- [x] ~~Run `/pr` command to create PR and monitor CI~~ (N/A: the PR is opened
after this checklist is done; CI is watched on GitHub)

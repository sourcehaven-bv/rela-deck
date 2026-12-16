---
id: DOCS-39NSMD
type: docs-checklist
title: 'Docs: TKT-94DNL1'
status: done
---

## Code Documentation

- [x] Comments where logic isn't obvious: why the offer runs before the open project is released and not before the menu exists, and the fallback when a file system has no exclusive rename (`configrename.go`)
- [x] Function/type docs if public API: godoc on every new function; no exported API

## Project Documentation

- [x] README updated (if applicable): the new config name
- [x] ~~AGENTS.md updated (if new patterns)~~ (N/A: no new pattern)
- [x] ~~Help text accurate (if CLI changes)~~ (N/A: no CLI change)

## User-facing Documentation

- [x] The desktop welcome page and frontend texts name app.yaml; rela's desktop guide already documents the rename (rela#411), and the dialog explains itself

## External Documentation

- [x] ~~Changelog entry added~~ (N/A: the release changelog is generated from commits)
- [x] ~~API docs updated (if applicable)~~ (N/A: no API change)

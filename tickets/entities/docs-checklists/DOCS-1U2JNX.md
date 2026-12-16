---
id: DOCS-1U2JNX
type: docs-checklist
title: 'Docs: TKT-80JY31'
status: done
---

<!-- @managed: agent-workflow v1 -->

## Code Documentation

- [x] Comments where logic isn't obvious: why a redacted field counts as empty, why kept fields stay until the entity changes, why SectionEditForm filters only its rows
- [x] Function/type docs if public API: docs on `isFieldEmpty`, `useEmptyFieldHiding`, `useShowEmptyFields`, `EmptyFieldsToggle`, the `hiddenProperties` and `onFieldEdited` props

## Project Documentation

- [x] ~~README updated (if applicable)~~ (N/A: no project-level change)
- [x] ~~AGENTS.md updated (if new patterns)~~ (N/A: no new convention)
- [x] ~~Help text accurate (if CLI changes)~~ (N/A: no CLI change)

## User-facing Documentation

- [x] Config docs live in rela: `GUIDE-data-entry.md` "Hiding empty fields" and the key table (sourcehaven-bv/rela#542)
- [x] ~~Security guide~~ (N/A: presentation only)

## External Documentation

- [x] ~~Changelog entry added~~ (N/A: generated from commits)
- [x] API docs updated (if applicable): rela `api-reference.md` names the `empty_fields` value of `hide`

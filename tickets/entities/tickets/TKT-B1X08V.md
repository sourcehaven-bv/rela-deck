---
id: TKT-B1X08V
type: ticket
title: List group colours accept shades and palette colours
kind: enhancement
priority: medium
effort: s
started: "2026-12-16"
completed: "2026-12-16"
status: done
---

## Description

A list group's `color` (in `group_by.groups`) accepts only bare hue names.
`styles:` already accepts a kit shade (`red/700`) and a name from
`palette.colors`. Accept the same forms for a group, so a group heading dot can
match a design system exactly.

The rela change validates the group colour with `ParseColor` and serves its
style class as `class` on each group. This ticket makes the SPA paint the group
dot from that class, with the bare-hue `color` as the fallback.

## Acceptance

- A group with `color: red/700` shows the kit shade dot.
- A group with `color: brand` (a `palette.colors` name) shows that colour.
- A bare hue still shows its dot.
- Unit tests cover each form and an unknown class.

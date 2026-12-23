---
id: TKT-7L4FSG
type: ticket
title: Show only listed groups, name the add control and scale text
kind: enhancement
priority: medium
effort: s
started: "2026-12-23"
completed: "2026-12-23"
status: done
---

## Description

Three `ui.deck` settings, and a quieter quick-add control on a board.

- `lists.<id>.listed_groups_only` shows the groups of `group_by.groups`, in
that order, instead of one group per enum value. A computed grouping could
also choose its groups, but it gives a new entity no value, so **Add** in a
group saved the form's default.
- `add_label` on a list or board is the text of its add control.
- `font_scale` multiplies every text size, from 0.8 to 1.5.

## Acceptance criteria

1. A listed group shows when it is empty, and **Add** in it prefills its value.
2. A value that is not listed gets a group at the end when a row has it.
3. An unknown list, an unknown key, or a font scale outside the range is refused
at startup.
4. Without `font_scale` every text size is unchanged.
5. The quick-add control has no border or background until hover or focus.
6. Buttons do not show their keyboard shortcut. The shortcuts still work and are
announced with `aria-keyshortcuts`.
7. `lists.<id>.hide_checkboxes` turns row selection off, by mouse and keyboard.
`plain_links` shows a table's links in the text colour, underlined on hover.
8. An enum list with `styles:` shows those colours while it is being edited.

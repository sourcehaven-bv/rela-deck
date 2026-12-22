---
id: TKT-E28C3O
type: ticket
title: Display settings and dashboard checklists
kind: enhancement
priority: medium
effort: l
started: "2026-12-22"
status: review
---

## Description

The Atlas pages differ from their design in ways the UI could not be configured
for. Add display settings under `ui.deck` in `app.yaml`, and two changes that
need no setting.

- `boards`, `entity_page`, `dot_colors`, `forms`, `checklists`: see README
"Display settings".
- An entity page offers no empty fields toggle to a reader with an edit form;
that form shows every field.
- The log names an update without recorded fields "Saved", and names a text
change when rela recorded `content_changed`.
- A dashboard shows its cards before the project-wide validation check
finishes, and a failed check fails only its own card.

Out of scope: a form field for an incoming relation.

## Acceptance criteria

- The server refuses an unknown key, board, form, dashboard or list, and a
color that is not `#rrggbb`.
- A checklist that does not fit its card or the schema is logged and the card
stays a table.
- A tick saves `done`, offers Undo, and reverts with an error message when the
server refuses it.
- The row's box is disabled when `_actions` or `_fields` refuse the write.
- Without `ui.deck` settings the pages look as before, apart from the changes
above that need no setting.

## Threat model

- Input: the operator's `app.yaml` (trusted). Colors reach an inline style, so
only `#` and six hex digits pass. Labels render as text.
- `/_config` serves the settings to every reader: ids, labels and colors of
the configuration, no entity data.
- A tick is an ordinary PATCH. The server's ACL decides; the disabled box is a
convenience. The PATCH carries the version of the value on screen, so it cannot
overwrite another person's change.
- Permissions come from the list endpoint, which already filters rows and
fields for the reader. A row it does not return stays disabled.

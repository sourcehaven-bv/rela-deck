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

- `boards`, `entity_pages`, `dot_colors`, `forms`, `checklists`: see README
"Display settings".
- `entity_pages` is keyed by entity type. A type that is not listed keeps its
full header.
- A section offers no empty fields toggle when the reader's edit form contains
every hidden field of that section. Otherwise the toggle stays.
- The log names an update without recorded fields "Saved", and names a text
change when rela recorded `content_changed`.
- A dashboard shows its cards before the project-wide validation check
finishes, and a failed check fails only its own card.

Out of scope: a form field for an incoming relation.

## Acceptance criteria

- The server refuses an unknown key, board, form, dashboard or list, and a
color that is not `#rrggbb`.
- `rela-deck` refuses to start on an unknown entity type in `entity_pages`. In
tenant mode, in the desktop app and after a reload it logs and ignores the
entry, because a refusal there would stop projects that already run.
- A checklist that does not fit its card or the schema is logged and the card
stays a table.
- A tick saves `done`, offers Undo, and reverts with an error message when the
server refuses it. The other rows keep their state and their Undo.
- The row's box is disabled when `_actions` or `_fields` refuse the write, and
when the row has no version token.
- Without `ui.deck` settings the pages look as before, apart from the changes
above that need no setting.

## Threat model

- Input: the operator's `app.yaml` (trusted). Colors reach an inline style, so
only `#` and six hex digits pass. Labels render as text.
- `/_config` serves the settings to every reader: ids, labels and colors of
the configuration, no entity data.
- A tick is an ordinary PATCH. The server's ACL decides; the disabled box is a
convenience. The PATCH carries the version of the value on screen, so it cannot
overwrite another person's change. Without a version no PATCH is sent.
- Permissions come from the list endpoint, which already filters rows and
fields for the reader. The read asks for the verdict on the status field. A row
it never returned stays disabled.

## Accepted limitation

Unticking writes back the status from before the tick. If somebody else moves
the task to another status and back to done in the meantime, unticking still
restores that older status.

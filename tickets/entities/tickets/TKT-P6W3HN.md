---
id: TKT-P6W3HN
type: ticket
title: Show a table section as a task list
kind: enhancement
priority: medium
effort: s
started: "2026-12-23"
completed: "2026-12-23"
status: done
---

## Description

A `display: table` section of an entity page can show its rows as tasks, with
`ui.deck.entity_pages.<entity type>.task_sections.<section source>`:

- the heading shows the number of rows;
- each row has a status icon, the title, a short date and the person;
- the date and the person are grey, green when the task is done, and red when
the date has passed and the task is not done;
- the control that adds a task is a plain line under the rows.

## Threat model

Assets: the values of the listed entities, the names of the linked people, and
the number of rows.

| # | Threat | Measure |
|---|--------|---------|
| T1 | The list shows a value or a person that the user may not read. | It uses only the rows and cells the server already sends for the section. It makes no request of its own. |
| T2 | The count reveals hidden rows. | It counts the rows the server sent. The server leaves out rows the user may not read. |
| T3 | A hidden status makes a done task look late. | A row without a status value is never shown as late or done. |
| T4 | A user can add or move a row without the right to do so. | Both controls appear only when the server offers them, and the server checks each write as before. |
| T5 | A link in a cell leads out of the application. | The title uses the same cell component as the table, which checks the link. |
| T6 | A setting that does not fit hides data without notice. | The server logs it and leaves it out, and the section stays a table. |

## Design

1. The setting names the section by its `source`, on the page of one entity
type. It names the `status` property, its `done` values, and optionally the
`date` property, the `person` relation and an `add_label`.
2. The status, date and person must be columns of the section, because only
columns are sent. No endpoint changes.
3. The startup check covers keys and missing values. It cannot see the views or
the schema, so the server checks the columns and values when it serves the
config.
4. A section with `group_by`, `columns_by_type` or an editable column is
refused, because the list has no place for groups and inputs.
5. A done task is never late. A task due today is not late. "Today" is the day
in the user's time zone.
6. The late state and the status have a text for screen readers.

## Design review

- T1, T2 and T4: the list is another layout of the same answer. Holds.
- T3: a task with an empty status and a passed date is not marked. Accepted.
- T6: the page also checks the columns it receives, since a type can have more
than one view. It shows the table when they do not fit. Holds.

## Acceptance criteria

1. Without the setting, the section is unchanged.
2. Rows can still be opened, edited and reordered, with the mouse and the
keyboard.
3. An empty section shows its message, and the add control when the user may
create.
4. At 375 pixels nothing overflows, and the date and person stay visible.

---
id: TKT-H4VQ7C
type: ticket
title: Attachment cards after the design, and subtasks of the page's own type
kind: enhancement
priority: medium
effort: s
started: "2026-12-23"
completed: "2026-12-24"
status: done
---

## Description

- A file field shows its label above the cards, also with `single_column`.
- A card has a document icon with a cut corner and a white symbol. The kind and
the action stay on one line. With a pointer that can hover, the remove button takes
no room from the name.
- `task_sections.<source>.add_own_type` limits the add control of the section to
the entity type of the page. One type is left, so the control opens the form
directly instead of a menu.
- A page with `hide_empty_fields` has one button, in a dividing line, that shows
the empty fields. A reader with an edit form gets it too.

## Threat model

- **Assets:** the right to create an entity and to link it.
- **Boundary:** the browser asks the server to create. The server checks both the
create and the link, whatever the page offers.
- **T1, the setting offers a type the user may not create:** it only removes
types from the list that the server sends, and never adds one.
- **T2, the setting is taken for access control:** a user with the rights can
still create and link another type through the API or an edit form. The README
says that the setting changes only what the page offers.
- **T3, a file name in the new card layout runs as markup:** the name stays a
text binding. The new symbols are fixed markup without user input.
- **T4, the button points at a redacted field:** a reader without an edit form
had the button before. The server sends no value for a redacted field, so the
button cannot show one.

Design review: no new endpoint, input or stored data. No finding is open.

## Acceptance criteria

1. The label of a file field is above the cards on every page layout.
2. The page of type A offers only A in its section with `add_own_type`, without a
menu. The page header offers the same for that relation.
3. Without the right to create A, there is no add control.
4. Without `add_own_type` the control offers every type, as before.
5. A page with an empty hidden field has one button to show them, under the first
section that hides one. A page without an empty field has none.

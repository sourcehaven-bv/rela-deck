---
id: TKT-EP6BAR
type: ticket
title: Entity page with one column, an icon bar and no change list
kind: enhancement
priority: medium
effort: m
started: "2026-12-23"
completed: "2026-12-23"
status: done
---

## Description

Five optional `ui.deck` settings for the entity page. Without them no page
changes.

- `entity_pages.<type>.single_column` puts every field on its own line.
- `entity_pages.<type>.subtle_body_heading` shows the body's heading as a label.
- `entity_pages.<type>.icon_bar` replaces the navigation bar and the header
buttons with one bar of icons.
- `entity_pages.<type>.body_comments_only` offers a new comment only on the body.
The panel keeps its form, without a field picker, so it needs no text selection.
- `hide_changes` leaves the "Changes" block off every entity page.
`header_buttons.history` hides that block too, but also removes "History" from
the menu.

## Threat model

Assets: the rights on comments, the change history, and the entity's values.

| # | Threat | Measure |
|---|--------|---------|
| T1 | `body_comments_only` is taken for an access rule. | It only changes the page. The README says so. The server checks each comment as before, and accepts one on a field from another client. |
| T2 | `hide_changes` is taken for a way to hide history. | "History" stays in the menu and the server records as before. |
| T3 | An action in the "⋯" menu skips a right. | The menu uses the same offers from the server as the buttons did. |
| T4 | A copied link reveals more than the page. | It holds only the address of the entity. The server checks the reader. |

## Acceptance criteria

1. With `single_column`, each field of the entity has its label at the left, at
a fixed width, and its value at the right, whatever its `span`. Up to 640px the
layout is that of any other page. Fields of related entities do not change.
2. With `subtle_body_heading`, the heading is an `h2` of regular weight, muted
color and label size. A first heading in the body with the same text is hidden.
Other headings do not change.
3. With `icon_bar`, the bar holds copy link, attachments, edit, "⋯" and
collapse, with a line below it, and the title follows. There is no back link,
position, list name or previous or next button.
4. The "⋯" menu holds every other action: commands, create, previous, next,
history, export, pile, duplicate and delete. The keys E, Delete, P and N work.
5. No button or menu item in the bar shows a key. Each icon has an accessible
name and a tooltip, in English and Dutch, in the muted text color.
6. The attachments icon shows only if the page has a file field the reader can
reach. It moves focus to that field.
7. Copy link copies the address of the entity without the list it came from, and
confirms with a toast.
8. Collapse returns to `return_to`, or to the view the reader came from with the
entity open in its side panel, or to the first list of the type.
9. With `hide_changes`, no entity page or side panel shows or requests the change
list. "History" in the menu stays, and the server records as before.
10. An unknown key or a value that is not a boolean is refused at startup.
11. With `body_comments_only`, a new comment is possible with the keyboard only,
and on an empty body.

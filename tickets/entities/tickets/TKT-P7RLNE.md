---
id: TKT-P7RLNE
type: ticket
title: Show the parent of an entity as a line above its title
kind: enhancement
priority: medium
effort: s
started: "2026-12-24"
completed: "2026-12-24"
status: done
---

## Description

A subtask shows its parent as a card with a badge, an ID and a status. That is
much space for one link.

`ui.deck.entity_pages.<type>.parent_line` moves a section to one line above the
title: the heading of the section, then a link per entity.

- `source` names the section. The page no longer draws it as a section.
- `relation` is optional. It names the incoming relation behind the section. The
page then offers "Unlink from (title)" in its "⋯" menu. The view must have an
incoming field of that relation in an entry section: the server sends the right to
remove the link on that field. The page does not draw the field itself.

## Threat model

- **Assets:** the link between two entities, and the title of the parent.
- **Boundary:** the browser asks the server to remove a link. The server checks
the right on every request.
- **T1, a reader sees a parent they may not read:** the line shows only the
entities that the server sends for the section, and it leaves out unreadable ones.
- **T2, a reader without the right removes a link:** the menu item needs
`removable: true` on the field. A missing value counts as no. The server checks
again and can refuse, and the page then shows the error.
- **T3, a link is removed by accident:** the page asks for confirmation. The
entities stay, and the link can be made again.
- **T4, the wrong link is removed:** the request names the entity on screen, the
relation and the ID of the parent. The ID is taken when the user opens the
confirmation, so a later page change does not alter it.
- **T5, a title runs as markup:** titles are text bindings.
- **T6, a wrong setting hides a section:** the server reports an unknown key and a
missing `source`. A `source` without a cards section changes nothing. The log
names it, and a `relation` without its field.

Design review: no new endpoint and no new stored data. The page uses the existing
route to remove a relation. No finding is open.

## Acceptance criteria

1. The section in `parent_line.source` shows as a line above the title, with a
link per entity, and not as a section.
2. Without a parent there is no line.
3. The menu offers to unlink only with `relation` set and with the right to do so.
4. After confirmation the link is gone and the line disappears.
5. A page without `parent_line` is unchanged.

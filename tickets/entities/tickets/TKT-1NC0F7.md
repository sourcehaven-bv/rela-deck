---
id: TKT-1NC0F7
type: ticket
title: Show and change an incoming relation among an entity's fields
kind: enhancement
priority: medium
effort: m
started: "2026-12-22"
completed: "2026-12-22"
status: done
---

## Description

rela serves a relation field with `direction: incoming` in a `properties`
section (rela TKT-ROK3IMR): the entities whose edges end at the entry, such as
the owner of a task. Show it like the other fields, and let a reader change it
where the server allows that.

Out of scope: a search box in the menu, creating a new source from the field,
and the rela pin in `go.mod`. The pin moves after rela merges.

## Acceptance criteria

1. The field shows the sources as links with their title.
2. A field without `creatable` and `removable`, or on a relation without an
inverse id, is read-only.
3. `creatable` allows adding, `removable` allows removing. Neither stands in for
the other.
4. A field at `max_incoming: 1` is replaced in one PATCH with `remove` and
`add`, and only when both are allowed. At another maximum the field offers no
add.
5. A refused write shows the error and restores the old value, or shows the
reloaded value if one arrived during the save. A second pick during a save sends
nothing.
6. The field can be changed with the keyboard, and the button has a name.
7. Under `hide_empty_fields` an empty field stays when the reader can fill it:
`render: input`, `creatable` and a known inverse id. It then does not count as
hidden, so it adds nothing to the button and its section shows no "No values".
Without that right it hides like an empty outgoing one. The
button that shows the empty fields is absent when the reader may update the
entity and its edit form has all of them. A form field counts only for the same
direction of the relation.

## Threat model

The design and its threats 3 and 4 are in atlas,
`docs/figma-afstemming.md`, step 2.

- Access: the server decides. `creatable` and `removable` only choose what the
page offers, and an absent value counts as no. Each PATCH is authorized again.
- Reading: the page shows only the sources the server sends. When a hidden
source fills the field, an add is refused and the page shows the error.
- Concurrent change: the PATCH carries no `If-Match` and no `preconditions`. The
server's relations token covers outgoing edges only. A write names the
edges it adds and removes, so it cannot remove an edge that was not on screen.
When somebody else has replaced the source of a full field, the add exceeds
the maximum and the server refuses the whole PATCH.
- Titles render as text.

TKT-H4VQ7C replaces criterion 7: the button now also shows for a reader with an
edit form.

---
id: TKT-912LF9
type: ticket
title: Quick capture from the command palette
kind: enhancement
priority: medium
effort: l
started: "2026-12-24"
completed: "2026-12-24"
status: done
---

## Description

The command palette becomes the one entry point for search, navigation, actions
and creation. A person types `task: buy milk` and presses Enter; the item is
created with the defaults of its form and list. Shift+Enter opens the full form
with the text filled in. The palette also offers "New ..." entries, the lists
and pages of the sidebar, and the actions of list headers.

`ui.deck.quick_entry` gains `targets:`, a list of `{prefix, form, list}`. The
single `form`/`list` stays valid. The `q` key, `/quick` and the desktop popup
open the palette in create mode, where text without a prefix goes to the first
target the person may create.

A create form now takes the relation defaults of its form from the server (`GET
/_assign?form=`), so `$user` works for a relation too.

This is the web UI part of sourcehaven-bv/rela#520.

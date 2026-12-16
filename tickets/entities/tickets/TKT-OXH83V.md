---
id: TKT-OXH83V
type: ticket
title: 'Create menu: stay on the page after a create (spaces[].after_create)'
kind: enhancement
priority: medium
effort: s
started: "2026-12-16"
completed: "2026-12-16"
status: done
---

## Description

The space's Create menu opens the create form in a dialog. After a save it opens
the new entity's page. A space can now keep the user on the current page
instead: `spaces[].after_create: stay`. After a save the dialog closes, the page
stays, its lists refresh, and a toast names the new entity. On an entity page
the new entity is still linked to the page's entity first.

`after_create: open` (the default) keeps today's behaviour. The key is a rela
config key; the rela PR adds it and serves it on `/_sidebar` as `after_create`.
This ticket uses it in the SPA and bumps the rela pin.

The create dialog is the existing `InlineCreateFormModal`, the same one a
section's `create: {flow: modal}` uses. No second modal flow.

## Threat model

- `after_create` comes from app.yaml (owner or the Configure editor) and is checked against an allowlist of two values. The SPA treats anything but `stay` as `open`.
- It changes only where the UI goes after a create the server already authorized. The create and link requests are re-authorized as before.
- The page refreshes through the gated endpoints after the server's change event, so a type the user cannot read stays hidden.
- The toast shows the new entity's title as text; it is the user's own input.

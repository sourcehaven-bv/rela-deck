---
id: TKT-YYOO0P
type: ticket
title: Body editor read-only when a fields grant keeps the body read-only
kind: enhancement
priority: high
effort: s
started: "2026-12-12"
completed: "2026-12-12"
status: done
description: Lock the body editor on the entity page and the edit form when _fields._content.writable is false.
---

## Problem

The server can now keep the body text of an entity read-only for a role whose
`fields:` block does not name `_content` (rela TKT-263EZCV). It reports this as
`_fields._content.writable: false`. The entity page and the edit form still
offer the body editor, so the user types a change that the server then refuses.

## Desired behaviour

The body editor on the entity page and in the edit form is read-only when
`_fields._content.writable` is `false`. Create forms are unaffected.

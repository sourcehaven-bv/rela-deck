---
id: TKT-EU81L0
type: ticket
title: Show copy guard refusals at the copy button
kind: enhancement
priority: medium
effort: s
started: "2026-12-12"
completed: "2026-12-12"
status: done
---

## Description

rela TKT-45B6U09 lets a copy name `guard.validations`. A copy refused by its
rules returns 422 `copy_guard_failed` with one `errors[]` entry per problem
(`message` is the text to show; code `rule` or `rule_unchecked`). The SPA showed
such a refusal as a generic "Copy failed" toast, so the reader could not see
what to fix.

## Design

- `EntityDetail.runCopy` recognises `copy_guard_failed` and passes a `CopyRefusal` (offer, label, messages) to `CopyMenu`. Other errors keep the toast. A refusal for an entity the reader has left stays a toast, naming the subject.
- `CopyMenu` wraps its control in `RlPopover` and opens it with the messages, anchored to the button. Escape or a click outside closes it; the next invoke clears it.
- `CopyOffer` gains `checks?: boolean`.
- Messages render as text, never `v-html`. The server decides what they may name (rela TKT-45B6U09 threat model).

## Acceptance

- A refused copy opens a panel at the copy button listing each message.
- No toast for a refusal; other errors still toast.
- Unit tests cover the panel and the wiring.

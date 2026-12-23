---
id: TKT-R3H8WL
type: ticket
title: Let a page finish its first load while changes come in
kind: enhancement
priority: medium
effort: xs
started: "2026-12-23"
completed: "2026-12-23"
status: done
---

## Description

A page that was still loading started again on every change event from the
server. While changes followed each other faster than the load took, for
example during an import, a board kept showing "Loading board...".

The first load now finishes. The page then refetches once, so it also shows the
changes that came in meanwhile. A page that already shows data refetches on each
event, as before.

## Acceptance criteria

1. Events during a first load do not stop it.
2. After that load, one refetch follows, whatever the number of events.

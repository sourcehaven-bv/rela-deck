---
id: TKT-LM3E93
type: ticket
title: Coalesce hidden detail refreshes until the tab becomes visible
kind: refactor
priority: high
effort: s
started: "2026-12-30"
completed: "2026-12-30"
status: done
---

Measure idle and hidden tab reads from type-level events at 30 second intervals.
Keep visible updates and session write ordering; cancel queued work on unmount.

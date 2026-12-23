---
id: RR-F2PKV7
type: review-response
title: Live updates of a board, list and tab page still stop a first load
finding: >-
  The live subscriptions of KanbanView, EntityList and PageView invalidate their query directly, so an event stops a load that has no data yet.
severity: significant
status: addressed
resolution: >-
  They use invalidateWhenVisible, which waits for a first load.
---

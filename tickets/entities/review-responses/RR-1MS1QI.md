---
id: RR-1MS1QI
type: review-response
title: Local refresh duplicates the SSE refresh
finding: The server sends entity:changed to the creating client too. A local announce adds a second fetch and still misses the anchor detail tab and live views.
severity: significant
resolution: Dropped the useEvents extraction. The page refreshes through the server's change events as for any change. linkCreated keeps its list invalidation.
status: addressed
---

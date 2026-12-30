---
id: PLAN-UFN0D5
type: planning-checklist
title: 'Planning: Coalesce hidden detail refreshes until the tab becomes visible'
started: "2026-12-30"
completed: "2026-12-30"
status: done
---

## Understanding
- [x] Type events bypass the hidden tab queue and request a full session reload.
## Approach
- [x] Reuse visibleRefetch and preserve session ordering and visible debounce.
## Risk Assessment
- [x] Cancel on unmount. Test resume and active refresh. Preserve permission and reconnect behavior.

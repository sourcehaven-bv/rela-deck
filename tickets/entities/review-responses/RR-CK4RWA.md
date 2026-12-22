---
id: RR-CK4RWA
type: review-response
title: "A refused tick resets the other checklist rows"
finding: "After a refused write useChecklist read the whole list again. A list filtered on status no longer returns a row that was just ticked, so that row lost its tick and its Undo."
severity: significant
status: addressed
resolution: "A refused write reads only its own row again. When that read fails too, the row goes back to its previous value. A list read keeps done rows that the list leaves out and rows written since the read started. Covered in DashboardChecklist.test.ts and deck-settings.spec.ts."
---

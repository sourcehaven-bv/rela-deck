---
id: RR-1NCOLD
type: review-response
title: "A refused save shows a value older than the reload"
finding: "A reload that landed during a save was newer than the value shown before it. After a refusal the field went back to that older value. Outgoing fields did the same."
severity: significant
status: addressed
resolution: "When the targets changed during the save, a refusal shows the reloaded targets. Covered for both directions."
---

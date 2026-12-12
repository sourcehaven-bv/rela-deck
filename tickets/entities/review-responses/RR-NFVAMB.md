---
id: RR-NFVAMB
type: review-response
title: Escape left focus on the page body
finding: RlPopover restores focus only to an aria-haspopup trigger.
severity: significant
resolution: CopyMenu returns focus to the copy button when closing left focus nowhere; a click elsewhere keeps its focus. Tested.
status: addressed
---

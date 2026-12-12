---
id: RR-A9BRDU
type: review-response
title: Refusal lost when the copy button is not shown
finding: The popover was the only display, but runCopy also runs from overflow menus, the side panel and the phone layout.
severity: significant
resolution: runCopy anchors the refusal only when the desktop actions show the copy button; the overflow menus, side panel and phone layout get a toast with the messages. A test drives the phone path.
status: addressed
---

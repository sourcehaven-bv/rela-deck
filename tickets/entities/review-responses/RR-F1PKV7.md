---
id: RR-F1PKV7
type: review-response
title: Opening a multi-select closes the filter panel
finding: >-
  Opening a multi-select moves focus to its list, which is teleported to the body. The popover around it takes that as focus leaving and closes, so no value can be picked.
severity: critical
status: addressed
resolution: >-
  A popover counts a panel that one of its own controls names with aria-controls as inside. Tests use the real popover: FilterBar.multiselectPopover.test.ts and the InPopover story.
---

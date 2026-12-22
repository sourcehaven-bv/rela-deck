---
id: RR-1NCVFL
type: review-response
title: "A relation field warns about a discarded edit that did not exist"
finding: "A relation field that became read-only, such as after the last allowed remove, gave the warning that an unsaved edit was discarded."
severity: minor
status: addressed
resolution: "Relation fields save each pick at once, so the check skips them."
---

---
id: RR-CK4FVB
type: review-response
title: "The checklist read does not ask for field verdicts"
finding: "The list read did not send field_verdicts, so a reader who may update the task but not its status got an enabled box."
severity: significant
status: addressed
resolution: "The read sends field_verdicts with the checklist's property. A unit test asserts the parameter; an e2e case with an ACL that excludes the status field asserts the disabled box."
---

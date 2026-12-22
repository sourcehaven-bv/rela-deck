---
id: RR-CK4TKC
type: review-response
title: "A checklist row without a version token is written unconditionally"
finding: "A row without a version token got a PATCH without preconditions, which can overwrite another person's change."
severity: significant
status: addressed
resolution: "A row without a token has a disabled box, and every PATCH carries preconditions. Covered in DashboardChecklist.test.ts."
---

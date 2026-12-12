---
id: RR-T8G7JH
type: review-response
title: Tests only cover the helper
finding: No component test pinned the read-only form or the entity page gates.
severity: significant
resolution: DynamicForm.bodyreadonly.test.ts covers both form modes. EntityDetail.accept.test.ts checks inert checkboxes and a refused accept. The latter fails without the fix.
status: addressed
---

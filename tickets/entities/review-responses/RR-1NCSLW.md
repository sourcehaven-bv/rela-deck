---
id: RR-1NCSLW
type: review-response
title: "A slow menu takes focus from another field"
finding: "The choices load after the click. When the user moved on meanwhile, the menu still opened and took focus, so the next Enter assigned someone. Nothing showed that the choices were loading."
severity: significant
status: addressed
resolution: "The click focuses the button, which Safari does not do. After the load the menu opens only when the button still has focus. A spinner shows beside the button during the load. Covered in InlineRelationValue.incoming.test.ts."
---

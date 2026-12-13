---
id: RR-SDSRLW
type: review-response
title: Test gaps and brittle sibling assertion
finding: No header payload test in PageView; the previousElementSibling assertion is brittle; white-space pre-line has no effect.
severity: nit
reason: Sanitizer payloads are covered in utils/markdown.test.ts; the sibling assertion pins the required placement; pre-line is harmless.
status: wont-fix
---

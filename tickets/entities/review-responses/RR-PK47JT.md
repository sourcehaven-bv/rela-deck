---
id: RR-PK47JT
type: review-response
title: 'Code: group color typed as string'
finding: Widening color from ColorName to string loses checking.
severity: nit
reason: The server validates the name and sends the resolved class; a template-literal union would not cover palette.colors names and would add a type that only restates the server rule.
status: wont-fix
---

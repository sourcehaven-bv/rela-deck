---
id: RR-XQP1BL
type: review-response
title: Test edits the database without checking a row changed
finding: The test UPDATE could match no row and still pass setup.
severity: minor
resolution: The test requires exactly one changed row.
status: addressed
---

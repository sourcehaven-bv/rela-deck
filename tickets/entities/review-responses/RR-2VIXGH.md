---
id: RR-2VIXGH
type: review-response
title: 'Code: No values miscounts a repeated field'
finding: allEmpty compared a set size to the field count.
severity: minor
resolution: allEmpty checks every keyed field is in the empty set. Unit test with a repeated field.
status: addressed
---

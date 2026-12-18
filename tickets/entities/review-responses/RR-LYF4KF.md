---
id: RR-LYF4KF
type: review-response
title: 'Code: no EntityDetail test'
finding: Routing on the full list and the rendered rows were untested.
severity: significant
resolution: 'EntityDetail.hideEmptyFields.test.ts mounts the page: redacted and unset fields hide alike; an all-empty writable section still mounts SectionEditForm with every field.'
status: addressed
---

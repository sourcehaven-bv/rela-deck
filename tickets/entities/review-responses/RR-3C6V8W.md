---
id: RR-3C6V8W
type: review-response
title: A failed sidebar request looked like missing rights
finding: Create mode said that the person cannot create items when the request had failed.
severity: minor
resolution: The navigation store tells a failure apart. The panel shows a load error with a Retry button. A view test covers it.
status: addressed
---

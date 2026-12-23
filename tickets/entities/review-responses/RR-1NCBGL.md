---
id: RR-1NCBGL
type: review-response
title: "A failed reload after a refusal replaces the page"
finding: "After a refusal the page was read again as a full load. When that read failed, an error took the place of the page."
severity: minor
status: addressed
resolution: "The reload runs in the background. It keeps the page when it fails, and lands after the writes on their way. This covers refused properties too, because they use the same path."
---

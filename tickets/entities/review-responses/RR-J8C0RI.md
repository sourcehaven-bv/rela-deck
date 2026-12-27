---
id: RR-J8C0RI
type: review-response
title: The page panel and the palette could share element ids
finding: On /quick the inline panel and the global palette can both be mounted. Both gave a target row the same id, so aria-activedescendant could point at the wrong row.
severity: minor
resolution: The inline panel uses its own id prefix for these rows.
status: addressed
---

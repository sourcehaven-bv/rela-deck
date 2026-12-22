---
id: RR-CK4EPD
type: review-response
title: "entity_page applies to every entity type"
finding: "The compact header and open comments applied to all types, so types with command buttons lost them from the header."
severity: significant
status: addressed
resolution: "entity_page is replaced by entity_pages, keyed by entity type; the old key is refused. rela-deck refuses to start on an unknown type. Tests cover the refusal and the full header of a type that is not listed."
---

---
id: RR-UV2N4S
type: review-response
title: 'Design: sticky set keyed by section index'
finding: Sections are dropped per reader and per load, so indexes shift after a reload and the sticky set lands on the wrong section.
severity: significant
resolution: One sticky set of field keys (property or relation:name) per served entity, reset when the served entity changes.
status: addressed
---

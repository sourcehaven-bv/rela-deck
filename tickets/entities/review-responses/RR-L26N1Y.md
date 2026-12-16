---
id: RR-L26N1Y
type: review-response
title: 'Design: wire shape'
finding: v1.ViewSection.hide already carries presentation flags; a separate bool adds a second mechanism.
severity: minor
resolution: The flag rides hide as "empty_fields". The SPA reads it from the view response only.
status: addressed
---

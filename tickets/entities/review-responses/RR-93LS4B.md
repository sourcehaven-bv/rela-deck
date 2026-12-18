---
id: RR-93LS4B
type: review-response
title: 'Design: toggle and sticky set undefined together'
finding: If fields revealed by the toggle became sticky, toggling off would do nothing; N was undefined.
severity: minor
resolution: Only a field shown because it had a value becomes sticky. N counts fields currently hidden.
status: addressed
---

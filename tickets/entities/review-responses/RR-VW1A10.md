---
id: RR-VW1A10
type: review-response
title: 'Code: hue loop hard-codes badge-gray'
finding: The every-hue test hard-codes the grey class.
severity: nit
reason: The server emits badge-gray for grey by design (Color.StyleClass); the test states that contract on purpose.
status: wont-fix
---

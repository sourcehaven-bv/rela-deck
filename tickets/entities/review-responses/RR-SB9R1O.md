---
id: RR-SB9R1O
type: review-response
title: A list default that clears a property reached the create request
finding: The list assign block may set a property to null to clear it. Quick capture sent that null in the body of a new item.
severity: minor
resolution: useQuickCapture drops null, undefined and empty values before the create. A unit test pins it.
status: addressed
---

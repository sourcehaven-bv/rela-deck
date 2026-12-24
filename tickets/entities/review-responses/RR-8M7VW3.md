---
id: RR-8M7VW3
type: review-response
title: Leaving /quick could wait forever
finding: The leave guard waited without a limit for a save, and a saving form refused without a word.
severity: minor
resolution: The guard waits at most 5 seconds and then asks, for both a capture and the form. The wait reads the save state, so no stored promise can be overwritten by a second create. Tests use a save that never ends.
status: addressed
---

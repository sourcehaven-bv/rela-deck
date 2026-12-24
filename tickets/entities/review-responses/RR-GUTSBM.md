---
id: RR-GUTSBM
type: review-response
title: Closing the prefilled form discarded the typed text without asking
finding: The form took its prefill as the unchanged state, so Escape and Cancel saw nothing to lose.
severity: significant
resolution: The prefill names the typed properties and the form counts them as unsaved. A unit test and the Playwright spec cover it.
status: addressed
---

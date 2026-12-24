---
id: RR-YLC47K
type: review-response
title: A new-tab link to the form would skip the list defaults
finding: A modified click on New opens a tab. The plain form route does not know the list, so the item would miss it without a word.
severity: minor
resolution: The link goes to /quick?new=<prefix>, which loads the list defaults and opens the form.
status: addressed
---

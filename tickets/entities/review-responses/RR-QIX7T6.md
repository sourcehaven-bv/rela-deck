---
id: RR-QIX7T6
type: review-response
title: Capture could save an item without its owner, project or template relations
finding: Capture dropped every conditional default, saved without a relation default the server left out, ignored the relations of the template, and ranked form defaults above the template.
severity: significant
resolution: planCapture computes what the untouched form would save. Capture saves only that plus the text and otherwise opens the form. For a user without an entity it saves and names the relation left empty. Unit tests cover each case.
status: addressed
---

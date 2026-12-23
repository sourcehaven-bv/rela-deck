---
id: RR-F5PKV7
type: review-response
title: A valid setting is refused when types share a property name
finding: >-
  The schema summary has one type per property name. When entity types declare a name with different types, a valid date or avatar property is refused.
severity: significant
status: addressed
resolution: >-
  Another type gives a warning only, and an unknown name is still refused. For the avatar the page checks the type per entity type, so a text property never becomes a photo address. A task section shows a value that is not a date as text.
---

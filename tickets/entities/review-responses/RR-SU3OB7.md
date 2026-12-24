---
id: RR-SU3OB7
type: review-response
title: An unresolved signed-in user gives an item without its owner
finding: A $user default resolves to nothing while the user is unknown, and the create would go out without it.
severity: significant
resolution: An unresolved $user default counts as defaults that did not load, so the form opens.
status: addressed
---

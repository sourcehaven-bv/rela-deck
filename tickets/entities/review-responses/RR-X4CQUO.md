---
id: RR-X4CQUO
type: review-response
title: 'Code: field hidden while its save runs'
finding: A field edited after the toggle revealed it could unmount while its save was pending, hiding a save error.
severity: significant
resolution: SectionEditForm calls onFieldEdited before the save; the page keeps that field until the entity changes. Unit tests in SectionEditForm and useEmptyFieldHiding.
status: addressed
---

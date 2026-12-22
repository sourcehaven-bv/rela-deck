---
id: RR-CK4EFE
type: review-response
title: "The empty fields toggle disappears while the form lacks a field"
finding: "The toggle was dropped for every reader with an edit form, also when that form does not contain a hidden field. Such a field was then unreachable."
severity: minor
status: addressed
resolution: "formShowsFields compares the hidden fields with the edit form. Hidden and conditional form fields do not count. Tests cover both outcomes, and one fails when toggleOffered always returns true."
---

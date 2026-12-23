---
id: RR-1NCTST
type: review-response
title: "Tests missed what the hosts pass on"
finding: "Tests still passed without the rights, the write queue or the error details in SectionEditForm, without the direction in the read-only view, without dropping the picked value, without translated errors and without aria-busy or aria-expanded."
severity: significant
status: addressed
resolution: "Each of these changes now fails a unit test, checked by making each change once. The e2e spec also checks the link of the read-only field."
---

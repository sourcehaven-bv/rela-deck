---
id: RR-SB30RJ
type: review-response
title: Extra dependency changes
finding: modernc.org/sqlite becomes direct and go-keyring moves to 0.2.9.
severity: nit
resolution: go-keyring 0.2.9 is rela's minimum since its own bump; modernc is direct for the test. Stated in the PR.
status: addressed
---

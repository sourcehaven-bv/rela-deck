---
id: RR-0B02BW
type: review-response
title: Relative folder not made absolute
finding: filepath.Dir(".") ends the walk at once.
severity: minor
resolution: The walk starts from filepath.Abs.
status: addressed
---

---
id: RR-ND1K0P
type: review-response
title: Intro flashes before a missing anchor
finding: showIntro was true while the anchor loaded, then vanished on 404.
severity: minor
resolution: Intro waits for the anchor; a test covers loading and 404 (b92148c9).
status: addressed
---

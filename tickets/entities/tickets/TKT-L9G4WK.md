---
id: TKT-L9G4WK
type: ticket
title: Show app.logo in the sidebar
kind: enhancement
priority: low
effort: xs
started: "2026-12-23"
completed: "2026-12-23"
status: done
---

## Description

The sidebar showed only a logo uploaded on the Settings page. A project that
keeps its configuration in version control could not set one there. The sidebar
now shows `app.logo` when no logo is uploaded.

## Threat model

| # | Threat | Measure |
|---|--------|---------|
| T1 | The address of the logo runs a script or loads another site's file. | The server validates the address and escapes it in the page. The browser loads it as an image, which runs no script. |

## Acceptance criteria

1. Without an uploaded logo, the sidebar shows `app.logo`.
2. An uploaded logo takes precedence.
3. Without either, the sidebar shows the standard mark.

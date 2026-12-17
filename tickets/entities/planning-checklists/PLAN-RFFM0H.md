---
id: PLAN-RFFM0H
type: planning-checklist
title: 'Planning: Changes panel: show field values and combined entries'
started: "2026-12-16"
completed: "2026-12-16"
status: done
---

## Scope and approach

Reuse ChangesPanel, changeText and the existing schema labels. Render the
optional fields and combined-entry metadata from the entity changes endpoint.
Keep summaries for earlier servers. No new dependency or HTML rendering.

## Acceptance and risks

Check enum labels, unset and long values, records without values, combined
entries and transient errors. The API controls which values are visible. Never
infer a missing value from the current entity. The 47 focused tests and full
frontend suite passed. ESLint reported warnings only. Server configuration is
documented in the Rela data entry guide.

---
id: TKT-Z5TEWN
type: ticket
title: 'Changes panel: show field values and combined entries'
kind: enhancement
priority: medium
effort: s
started: "2026-12-16"
completed: "2026-12-16"
status: done
description: Render old and new values and combined entries from the change log API.
---

## Description

The Changes panel on the entity page shows a bare "Changed: status" for an
update. rela now serves, per entity type's `entity_views.<type>.change_log`,
combined entries (`count`, `first_seq`, `first_time`) and `fields` with old and
new values (rela TKT-60J7BMC).

Render them: each valued field as "Status: open → done", fields without values
as "Changed: …", and a combined entry as "3 changes since <time>". An enum value
shows by its label, an unset value as a dash, and a long value is cut at 200
characters.

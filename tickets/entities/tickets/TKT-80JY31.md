---
id: TKT-80JY31
type: ticket
title: Hide empty fields in a properties section
kind: enhancement
priority: medium
effort: m
started: "2026-12-16"
completed: "2026-12-16"
status: done
---

## Description

A `display: properties` section shows every listed field. An unset field shows
as "Empty", so an entity with many optional fields gets a long column of "Empty"
rows.

Add `hide_empty_fields: true` on a `display: properties` section with `source:
entry`. The entity page then leaves out the fields that have no value. The edit
form is unchanged and keeps every field, so users fill them in there. The
section gets a "Show empty fields" toggle so a reader can see every field on the
page.

What counts as empty: no value, an empty or blank string, an empty list, or a
list of blank strings. `false` and `0` are values. A file field with an
attachment is not empty. A relation field is empty when it shows no targets.

A field that `visible:` redacts counts as empty. The page shows a redacted field
as "Empty" today, so hiding it with the unset fields keeps the two
indistinguishable, and the decision never depends on the hidden value. A field
locked by git-crypt shows its lock, as today.

A field shown on the page stays shown until the user leaves the entity, so a
field cleared in inline edit does not vanish under the cursor.

Needs a rela change: the config key, its validation and a wire flag on the view
section live in rela.

## Acceptance criteria

- `hide_empty_fields: true` on an entry properties section hides empty fields
on the entity page, in read-only and inline-edit sections.
- Config load refuses it on any other section display or source and in a form
side panel.
- A toggle shows and hides the empty fields; the choice is remembered in the
browser.
- The edit form shows every field.
- Redacted fields are treated exactly like unset fields.
- Unit tests, an e2e test, and the config docs in rela.

## Threat model

- Input: the operator's `app.yaml` (trusted) and the view response, which is
already gated and redacted for the reader. The flag changes presentation only.
No new endpoint and no new data on the wire beyond one bool.
- Redaction: a redacted field is hidden like an unset one. Whether it hides
depends only on `_redacted`, which the API already serves, never on its value,
so the page reveals nothing new about hidden values.
- Row-level ACL: relation targets the reader may not see are already absent;
an empty relation field hides, as it would show "Empty" today.
- The toggle preference in localStorage is a bool with no data in it.

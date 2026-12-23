---
id: TKT-F8M2DQ
type: ticket
title: Restyle modals, simplify the date field and add form settings
kind: enhancement
priority: medium
effort: m
started: "2026-12-23"
completed: "2026-12-23"
status: done
---

## Description

- Every modal has a grey title bar and a grey button bar that stay in place
while the body scrolls. The buttons start at the left, the main action first.
- The date field is one date input. The text box for a phrase such as "next
friday" is gone, with its parser and translations.
- `ui.deck.forms.<form id>` has three more settings, and each setting is
optional:
  - `add_another: false` hides **Create & add another**.
  - `template_select: false` hides the template choice. The form still starts
  from the template it selects by default.
  - `relation_from_parent: {<form relation>: <parent relation>}` fills an
  incoming relation of a create form from the entity the new one is created
  under. Example: a project created under an initiative starts with the person
  who `owns` the initiative as the person who `manages` the project.

## Threat model

Assets: the existence, id and title of the parent entity and of the entities
linked to it, and the relations a user can write.

| # | Threat | Measure |
|---|--------|---------|
| T1 | The default shows a person or a link that the user may not read. | The browser reads the parent's relation over the existing relations endpoint, in the user's own session. The server adds no read and no elevated right. Only an entity that is also in the field's own list of choices is selected. |
| T2 | An empty field tells the user that a hidden parent or person exists. | A refused read, a missing parent, a parent without an owner and an unreadable owner all give the same empty field. No message is shown. |
| T3 | A changed link in the address points at another parent. | The user can already read that relation directly. The address gives nothing more. |
| T4 | A default writes a link the user may not write. | The form sends the default in its normal create request, and the server checks that request as before. A field where the user may not add a link gets no default. |
| T5 | A slow answer replaces a choice of the user. | See the design: a default is used only while the user has not changed the field. |
| T6 | A default from one record or parent ends up on another. | The read belongs to one parent. An answer for an earlier parent, or for a closed form, is dropped. |
| T7 | A link is written that the user did not see. | The default is set by the visible field itself. A field that is not on screen gets none. |
| T8 | A setting is used as a permission. | `add_another` and `template_select` only change what the form shows. The README says so. |
| T9 | A crafted parent id in the address (`../x`) sends the read or the link to another endpoint. | The relation calls encode each id and relation name as one path segment and refuse a dot segment. The form ignores a `link_peer` that is empty, is a dot segment or holds `/`, `\`, `?` or `#`. |

## Design

1. The server checks the settings at startup: the form id, the keys, an entry
that sets nothing, an empty relation name, and `template_label` together with
`template_select: false`.
2. The startup check cannot read the schema or the fields of a form. The server
therefore checks relation names when it serves the config, as it does for
`entity_pages`. A form relation that is not an incoming relation field of the
form, or an unknown parent relation, is logged and left out.
3. The parent is the entity in the form's link context. Its type comes from its
id, or from the link relation when that allows one type only. A parent type
that the parent relation cannot point to is not read.
4. The form starts the read next to its other loading, and does not wait for it.
5. The relation field selects the default when all of these hold: the read and
the list of choices are ready, the field is empty, the user has not changed it,
nothing else prefilled the relation, and the user may add a link. A relation
that allows one source gets a default only when the parent has exactly one.
6. The user can remove or replace the default. The form remembers that the field
was changed, so the default does not return when the user moves between steps.
7. A default alone does not count as an unsaved change.
8. **Create & add another** clears the form, and the default applies again.

## Design review

- T1 and T3: the design needs no new endpoint and no new right. Holds.
- T2: one code path handles a refused, failed and empty read. The browser's
network log shows the status, which the user can request directly as well. An
unreadable owner is absent from the answer of the relations endpoint. Holds.
- T4: the default uses the same change event as a choice by hand. Holds.
- T5 and T6: a user can save before the answer arrives. The field is then empty
on screen, and no link is written. Accepted.
- T7: a relation on a later step gets its default when that step opens. A user
who jumps over the step sees no default, and none is written. Accepted.
- T9: a valid entity id holds only letters, digits, `-` and `_`, and an address
adds `@face`, so no valid parent is refused. Holds.
- Two owners for a field that takes one: choosing one of them would be a guess,
so the field stays empty.

## Acceptance criteria

1. Every modal has the title bar, the scrolling body and the button bar, in the
light and the dark theme and on a phone.
2. Text in a modal meets WCAG AA contrast.
3. The date field has one input.
4. Without the new settings a form behaves as before.
5. An unknown form, an unknown key, an entry that sets nothing, and
`template_label` with `template_select: false` are refused at startup.
6. With `template_select: false` the first field is at the top of the form body,
and the default template still applies.
7. The relation default is visible and can be changed or removed. It never
replaces a choice of the user or another prefill.
8. A parent that is missing, unreadable or has no owner leaves the field empty
without a message.

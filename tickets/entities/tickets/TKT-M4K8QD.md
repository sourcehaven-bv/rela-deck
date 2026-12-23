---
id: TKT-M4K8QD
type: ticket
title: Lay out a board card as labeled rows with a footer
kind: enhancement
priority: medium
effort: m
started: "2026-12-23"
completed: "2026-12-23"
status: done
---

## Description

A board can show its cards as labeled rows with a footer. The label of a row
is at the left and its values are at the right, as tags. The footer has a
person at the left, and counts and a date at the right.

Three `ui.deck` settings:

- `boards.<id>.card_footer` lists the card fields that move to the footer. A
name is a property, a relation, or `comments`. Every other card field is a
row, so a field that is not listed stays visible. The setting also switches
the layout on.
- `boards.<id>.card_avatar` names a `file` property of the person in the
footer. Without a photo the avatar shows initials.
- `types.<type>.marker` names an enum property that marks an entity of the
type. A relation tag on such a card takes its look from the target's value,
through `styles:`. The look is a color now. A shape may follow, so the name
does not mention color.

## Threat model

Assets: the photo of a person, the name of a person, the number of comments
and related entities, and the marker value of a related entity.

| Threat | Control |
| ------ | ------- |
| A reader sees a photo they may not read | The photo URL is built from the property value in the card data, which the server filters per reader. A hidden property or person gives no URL. The download route checks the entity, the property and the file again. |
| A hidden person or related entity shows through the card | The server leaves hidden ids out of the card's relations, so the person, the tag and the count leave them out too. The card does not say that something is hidden. |
| A comment count reaches a reader without the right to read comments | The server sends no count then, and the card shows none. |
| The marker reveals a hidden property | A hidden property is absent from the card data. The tag is then neutral, as for an entity without a value. |
| An uploaded file runs script or poses as an image | The file loads only in an `<img>`, which runs no script. The route sends it as a download with `nosniff` and a sandbox policy. A file that is not an image falls back to initials. |
| A photo URL sends the reader's address to another host | Only a `file` property counts. A text property with a URL is ignored, so every photo comes from the server itself. |
| A name or enum value injects markup or style | Text is escaped by the template. A tag's color comes from the style classes the server can send, and any other class is ignored. |
| A wrong setting hides a field | The server checks the settings. A footer that does not fit the card is logged, and the board keeps its ordinary cards, which show every field. |

Remaining risk: a large photo costs bandwidth per person on the board. Photos
load only when they come into view, and an `image` transform on the property
limits their size.

Design review: the design adds no endpoint and no request besides the photo,
and it reads only data the board already receives. No threat above needs a
change to it.

## Acceptance criteria

1. A board without `card_footer` renders as before.
2. A card field that is not in `card_footer` shows as a row.
3. Counts of 0, empty rows and empty footer parts are left out.
4. The date has no year when it is in the current year, and follows the
interface language.
5. Counts, the date and the avatar have a text a screen reader can read, in
Dutch and English.
6. A relation tag without a marker value, or of a type without a marker, is
grey.
7. An unknown key, an empty or repeated name, and `card_avatar` without
`card_footer` are refused at startup. A name that does not fit the card or the
schema is logged when the UI reads its configuration, and the setting is not
used.

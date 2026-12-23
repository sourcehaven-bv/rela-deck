---
id: TKT-A7F3QC
type: ticket
title: Show the files of a property as cards
kind: enhancement
priority: medium
effort: s
started: "2026-12-23"
completed: "2026-12-23"
status: done
---

## Description

A file property shows its files as cards under its own label, with the number
of files: "Attachments · 2". A card has an icon for the kind of file, the file
name, and a line with the kind and a download link. Below the cards is a plain
control to add a file.

This is the look on the entity page and in forms. A table cell keeps its
compact form. An image property (`display: {image: true}`) keeps its preview.

## Threat model

Assets: the files, and the page of the reader.

| Threat | Control |
| ------ | ------- |
| A file name injects markup | The name is shown as text and set as an attribute by the template. Nothing uses `v-html`. |
| A file name poses as another kind of file | The kind sets only the icon and its label. The full name is in the tooltip. The server sends every file as a download. |
| The download link leads elsewhere | The link is the address from the server, handled as before. No address is built from the file name. |
| A reader without the right to change files adds or removes one | The controls show under the same conditions as before, and the server checks every write. |
| A version from the past is changed | It renders read-only, and the upload and delete calls refuse it. |
| A dropped file replaces the page and loses the form | The field takes the drop in edit mode, also when it is full or busy. |

Design review: the change is in the display only. It adds no endpoint, no
request and no setting. No threat above needs a change to it.

## Acceptance criteria

1. The label shows the number of files, staged files included. It shows no
number without files.
2. The full file name is in the tooltip of a shortened name.
3. The download link has the file name in its accessible name.
4. Adding shows only with the right to add and below the maximum. A property
for one file offers to replace it.
5. Remove, preview, drag and drop, progress, errors, staged files and the
read-only state work as before.
6. The add control and the remove button work with the keyboard.
7. Text has a contrast of at least 4.5:1 and icons 3:1, in light and dark.
8. Texts are in Dutch and English.

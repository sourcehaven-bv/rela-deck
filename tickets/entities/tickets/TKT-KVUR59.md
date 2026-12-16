---
id: TKT-KVUR59
type: ticket
title: Offer to rename the old config name stored in a project database
kind: enhancement
priority: high
effort: s
started: "2026-12-16"
completed: "2026-12-16"
status: done
---

## Description

A desktop document keeps its config in its database. One set up by an older
desktop stores `data-entry.yaml` there, and rela now refuses it. rela added
`localbackend.RenameOldConfig` and `localbackend.IsOldConfigInDatabase` for
this.

When opening a project fails because its database stores the old name, the
desktop asks in a native dialog whether to rename the stored file. On yes it
calls `RenameOldConfig` and opens the project again. On no, or before the menu
exists, it shows the refusal as before.

## Threat model

- The rename runs only after the user agrees in a native dialog that page script cannot answer. Page script can start a project load, and so raise the dialog, as for the file rename.
- rela renames only its fixed name pairs, in one statement, never replaces a stored `app.yaml`, and refuses a project open elsewhere.
- The error names only config file names and the project path.

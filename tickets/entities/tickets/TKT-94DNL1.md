---
id: TKT-94DNL1
type: ticket
title: Rename data-entry.yaml to app.yaml, and offer the rename on the desktop
kind: enhancement
priority: high
effort: m
started: "2026-12-16"
completed: "2026-12-16"
status: done
---

## Description

rela renamed the project config file `data-entry.yaml` to `app.yaml`, and
`RELA_DATAENTRY_USER` to `RELA_DEV_USER`. rela refuses a project that has only
the old file name. rela-deck still uses the old names, so it cannot move its
rela pin past that change.

- Use the new names everywhere: the desktop setup, the welcome page, the e2e
and contract fixtures, `tickets/` and the docs.
- When the desktop opens a project folder that has `data-entry.yaml` and no
`app.yaml`, it offers to rename the file. On a yes it renames the file and opens
the project.
- Move the rela pin to a commit that includes the rename.

Out of scope: a `.rela` document keeps its config in its database, so the
desktop cannot rename it by renaming a file. Such a document shows rela's error.

## Threat model

- Input: the folder comes from the open dialog, the recent list, the command
line or a file association. The page cannot name the folder: the rename method
takes no argument and acts on the folder the desktop itself marked.
- The paths are the folder joined with two fixed names, so nothing outside the
folder is touched. A symlink named `data-entry.yaml` is renamed as a link; its
target is not changed.
- The rename never overwrites: it refuses when `app.yaml` exists. The check
and the rename are not atomic, but only the local user can change the folder in
between.
- Nothing runs without the user's yes, and the user can cancel.
- In a git folder the change shows as a rename for the user to commit.

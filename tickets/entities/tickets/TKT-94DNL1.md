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
  line, a file association, or the page through the bound `LoadProject`. The
  page can name any folder and so raise the dialog; the user's click on Rename
  in the native dialog, which page script cannot click, is the only gate.
  Cancel is the default.
- The paths are the project folder found at or above the chosen folder,
  joined with two fixed names. The search stops at the first project or
  `.rela` folder. A symlink named `data-entry.yaml` is renamed as a link; its
  target is not changed.
- On local macOS and Linux file systems the rename is atomic and never
  replaces an `app.yaml` (`renamex_np` with `RENAME_EXCL`, `renameat2` with
  `RENAME_NOREPLACE`). Where those are missing, such as on a network share,
  and on other platforms, the desktop checks and then renames. Another writer,
  such as a second machine on the share, can create `app.yaml` in between; on
  Windows the rename then replaces it.
- The files are checked again after the user answers.
- In a git folder the change shows as a rename for the user to commit.

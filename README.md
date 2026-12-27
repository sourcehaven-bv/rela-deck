# rela-deck

The web UI for [rela](https://github.com/sourcehaven-bv/rela): a data-entry
app generated from a rela project's schema and `app.yaml`, the server
that serves it, and the Rela Desktop app.

## Binaries

| Binary               | Purpose                                                       |
| -------------------- | ------------------------------------------------------------- |
| `rela-deck`          | `rela-server` plus the web UI (file storage)                  |
| `rela-deck-postgres` | The same on PostgreSQL                                        |
| `rela-deck-sqlite`   | The same on SQLite                                            |
| `rela-deck-docs`     | `rela-docs` with screenshots of the UI                        |
| `rela`               | The rela CLI, bundled in each release archive                 |
| Rela Desktop         | macOS and Windows app (Homebrew cask, DMG, MSI)               |

## Build

```bash
just build
```

The build needs Go and Node.js 22. `just dev` runs the server on rela's
example ticket tracker at <http://localhost:8080>.

## License

AGPL-3.0, like rela. See `LICENSE`.

## Dashboard flyouts

With a compatible rela server, add `open: flyout` to a named dashboard
in the sidebar. Select a linked row to open its details alongside the
dashboard. Use the Piles tab to view or create personal lists. A modified
click still opens the full dashboard.

Under a space’s `builtins`, set `piles`, `nav_filter` or `theme` to
`{hidden: true}` to remove those controls from the sidebar. Settings
still offers theme selection when dark mode is enabled.

## Display settings

`ui.deck` in `app.yaml` holds display settings. Every key is optional.
They change what the pages show, never what a user may read or write.

```yaml
ui:
  deck:
    boards:
      task_board:
        hide_card_ids: true
        add_label: Add task
        card_footer: [assigned, comments, has_subtask, due]
        card_avatar: photo
    types:
      project: { marker: mark }
    lists:
      task_list: { listed_groups_only: true, add_label: Add task }
    font_scale: 1.07
    hide_changes: true
    entity_pages:
      task:
        compact_header: true
        comments_open: true
        task_sections:
          subtasks:
            status: status
            done: [done]
            date: due
            person: assigned
            add_label: Add subtask
            add_own_type: true
      project: { single_column: true, subtle_body_heading: true, icon_bar: true }
    dot_colors: { green: "#24C067", red: "#F64644" }
    forms:
      create_task: { template_label: Kind }
      create_project:
        template_select: false
        add_another: false
        relation_from_parent: { manages: owns }
    checklists:
      - { dashboard: my_work, list: my_tasks, property: status, done: done, date: due }
```

- `boards`: per kanban, `hide_card_ids` leaves the ID off the cards.
  `add_label` is the text of the add control in each column. `card_footer` and
  `card_avatar` lay out the card; see [Card layout](#card-layout).
- `types`: per entity type, `marker` names the enum property that marks an
  entity of that type. A relation tag on a card with `card_footer` takes its
  color from that value, through `styles:`. Without a value or a style, the
  tag is grey.
- `lists`: per list, `listed_groups_only` shows the groups of
  `group_by.groups`, in that order, and needs a `group_by` on a choice list.
  Another value gets a group at the end when a row has it. When the
  grouping does not fit, the server logs it and the list shows all groups. `add_label` is the
  text of the add control. `hide_checkboxes` turns row selection off, and the
  bulk actions with it. `plain_links` shows links in the text color.
- `font_scale`: multiplies every text size, from 0.8 to 1.5.
- `hide_changes`: leaves the "Changes" block off every entity page. The history
  is still recorded, and "History" stays in the "⋯" menu. To hide that too, use
  `header_buttons.history`.
- `entity_pages`: per entity type, `compact_header` shows Edit as an icon and
  moves the other actions, command buttons included, into the "⋯" menu.
  `comments_open` opens the comments panel. `body_comments_only` offers new
  comments on the body only: on selected text, or on the whole body from the
  comments panel. Comments already on a field stay in the comments panel. This
  is a display setting: the API still accepts them.
  `single_column` puts each field on its own line, label left and value right.
  `subtle_body_heading` shows the heading of the body as small grey text.
  A first heading in the body with the same text is then hidden.
  `icon_bar` replaces the navigation bar and the header buttons with one bar of
  icons: copy link, attachments, edit, "⋯" and collapse. The "⋯" menu holds
  every other action, and previous and next. Collapse returns to where the
  reader came from, with the entity open in the side panel if that page has
  one. `icon_bar` makes `compact_header` superfluous.
  `task_sections` shows a section as a task list; see
  [Task sections](#task-sections).
  `parent_line: { source: parent, relation: has_subtask }` shows the cards
  section with that `source` as one line of links above the title. `relation`
  is optional: the "⋯" menu then offers to remove the link. For that, an entry
  section of the view needs a field with `relation: has_subtask` and
  `direction: incoming`. The page does not draw that field; it carries the
  right to remove the link. The schema must give the relation an `inverse`.
  With several parents, the page offers this only if the reader may remove
  every link. A relation without such a field gives an error in the log.
  Without `icon_bar` or `compact_header`, the menu shows only when the header
  buttons do not fit.
- `dot_colors`: the color of the status dots, as a quoted `#rrggbb`. The
  names are `grey`, `red`, `orange`, `green`, `blue` and `purple`. Badges
  keep their color. Dark mode keeps the standard dots.
- `forms`: per form, one or more of these keys:
  - `template_label` names the template field.
  - `template_select: false` hides the template field. The form still starts
    from the template it selects by default, so its text and values apply.
    It cannot be combined with `template_label`.
  - `add_another: false` hides "Create & add another".
  - `relation_from_parent` fills relation fields of a create form from the
    entity the new one is created under. Each entry is
    `<form relation>: <parent relation>`, and both are read as incoming
    relations. In the example, the person who `owns` an initiative starts as
    the person who `manages` a project created under it. The user can change
    or remove the value. The field stays empty when there is no parent, when
    the user cannot read the parent or the person, or when the parent has more
    people than the field accepts. A field that already has a value keeps it.
- `checklists`: shows a dashboard's `display: table` card for `list` as rows
  with a checkbox, the title and `date`. Ticking a row sets `property` to
  `done`. Leave `dashboard` out for the default dashboard. `property` and
  `list` must exist, and `date` must be a column of the card. `list` may leave
  done rows out: a ticked row stays until the page loads again.

The server refuses to start on an unknown key, board, form, dashboard
or list, on an invalid color, and on a form entry that sets nothing. A checklist whose card, property, value or
date does not fit is logged as an error, and its card stays a table. An
unknown entity type, or a `marker` that is not an enum property, is logged as
an error, and its entry is ignored. So is a `relation_from_parent` entry whose
first relation is not an incoming relation field of the form, or whose second
relation does not exist.

### Card layout

`card_footer` shows the card's fields as labeled rows with a footer. It lists
the fields in the footer. Every other field of the card is a row, so no field
disappears. A board without `card_footer` keeps its cards as they are.

A name is the `property` or `relation` of a card field, or `comments` for
`comments: true`. The footer shows:

- at the left, a relation shown by title: the person, as an avatar and a
  name. At most one name may be such a relation;
- at the right, in the order of the list, counts with an icon, and
  properties. A date leaves out the year when it is the current year.

A row shows its label unless the field has `show_label: false`. A relation in
a row shows each entity as a tag. A count of 0 and an empty field are left out.

`card_avatar` names a property of type `file` on the person, with a photo. The
photo follows the reader's rights on that property. Without a photo, or when
it does not load, the avatar shows initials. Photos show at 24 pixels, so
limit their size with an `image` transform on the property.

The server refuses to start on an empty `card_footer`, a repeated name, and a
`card_avatar` without `card_footer`. It cannot compare the names with the card
at startup. When a name is not a field of the card, or means more than one, the
server logs an error each time the page loads the configuration, and the board
keeps its ordinary cards. A `card_avatar` that seems to be of another type
gives a warning only, because entity types can share a property name.

### Task sections

`task_sections` shows a `display: table` section of the entity's page as a list
of tasks. The key is the `source` of the section. Each row has a status icon,
the title, the date and the person. The title is the first other column.
Further columns are not shown.

- `status` is the property with the status, and `done` lists its values that
  mean "done". Both are required.
- `date` is the property with the deadline, of type `date` or `datetime`. It
  leaves out the current year. A property that seems to be of another type
  gives a warning in the log.
- `person` is a relation, shown by title.
- `add_label` is the text of the add control. The section's `create:` decides
  whether there is one.
- `add_own_type: true` lets the add control make only the entity type of the
  page, so it opens the form directly instead of a menu. The page header offers
  the same for that relation. It changes what the page offers, not what a user
  may do: the API and edit forms still accept every type the schema allows.

The date and the person are green when the task is done, and red when the date
has passed and the task is not done. A task due today is not late, and neither
is a task without a readable status.

The page receives only the columns of the section, so `status`, `date` and
`person` must each be one. An incoming relation needs its direction:

```yaml
views:
  task:
    sections:
      - heading: Subtasks
        source: subtasks
        display: table
        columns:
          - { property: title, link: detail }
          - { property: status }
          - { property: due }
          - { relation: assigned, direction: incoming }
```

A missing `status` or `done` stops the server at startup. A section that does
not exist, is grouped, has an editable column or lacks a named column is logged
as an error, and it stays a table. So is an unknown `done` value.

## Incoming relation fields

A `properties` section can show the entities whose edges end at the entry,
such as the owner of a task. This needs a rela that knows `direction` on a
relation field. An older rela refuses `direction: incoming` at startup.

```yaml
fields:
  - relation: assigned
    direction: incoming
    render: input
```

The field shows each entity as a link. The button beside it opens a menu that
adds or removes one, as far as the server allows. The server reports those two
rights per field. Without them, without `render: input` or without an inverse
on the relation, the field is read-only.

With `max_incoming: 1`, picking another entity replaces the current one in one
write. That needs both rights. At a higher maximum, a full field offers no add
until one is removed.

Under `hide_empty_fields`, an empty field stays on the page for a reader who
can fill it: the field is editable, the server allows adding and the relation
has an inverse. For other readers it hides like any empty field.

The page has one button that shows the empty fields of every section with
`hide_empty_fields`. It is under the first of those sections with an empty field.
The browser remembers the choice.

A change is a PATCH that names only the relations it adds and removes. It
sends no `If-Match` and no `preconditions`. If someone else has given a
`max_incoming: 1` field another entity in the meantime, the server refuses a
replacement. The page shows an error and reads the entity again.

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

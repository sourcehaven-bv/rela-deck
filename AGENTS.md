# AGENTS.md

rela-deck is the web UI for [rela](https://github.com/sourcehaven-bv/rela):
the data-entry SPA, the server that embeds it, the desktop app, and the docs
builder that takes screenshots of it. rela itself (the graph, the API, the
CLI, `rela-server`) lives in the rela repository. This repository builds
against a pinned rela version.

## Layout

| Path                    | What it is                                                                 |
| ----------------------- | -------------------------------------------------------------------------- |
| `frontend/`             | Vue 3 SPA and the `rela-components` library (see `frontend/AGENTS.md`)     |
| `internal/dataentry`    | Serves the built SPA and the UI-only routes; `uiconfig` holds UI config keys |
| `internal/docscapture`  | Headless-Chrome screenshots for `screenshot{}` and `page{}` islands        |
| `cmd/rela-deck`         | `rela-server` with the UI (also `-postgres` and `-sqlite` builds)          |
| `cmd/rela-deck-docs`    | `rela-docs` with the UI and the browser linked                             |
| `cmd/rela-desktop`      | Wails desktop app                                                          |
| `e2e/`                  | Playwright suite against `rela-deck` (see `e2e/tests/AGENTS.md`)           |
| `tickets/`              | Tickets for the UI, a rela project                                         |

## Working with rela

- Go code may import rela only through its `pkg/` packages. rela enforces
  this with `TestUIModuleImportsOnlyPkg`. A change that needs something new
  from rela starts with a rela PR that exposes it under `pkg/`.
- `go.mod` pins a rela commit. `bump-rela.yml` moves the pin to the newest
  rela `develop` every day; `just bump-rela` does the same by hand.
- To change both at once, check out rela next to this repository and run
  `just work`. It writes an ignored `go.work` that uses `../rela`. Delete
  `go.work` to build against the pin again.
- Some tests read fixtures from rela (wire goldens, example projects, the
  markdown corpus). They find rela through `RELA_DIR`, or through
  `go list -m` when it is unset, so they follow `go.work` too. A fixture that
  both repositories check belongs to rela.

## Tickets

Use the rela CLI pinned in `go.mod` (`go tool rela` or `just build-cli`):

```bash
go tool rela --project=tickets list ticket --filter "entity.status == 'ready'"
go tool rela --project=tickets show TKT-XXXX
```

The workflow (statuses, checklists, review responses, leases) is the same as
in rela; see rela's `AGENTS.md`. `just tickets-check` runs the gates.

## Commands

`just build`, `just test`, `just lint`, `just comment-body`, `just e2e`,
`just dev` (runs `rela-deck` on a copy of rela's ticket-tracker prototype),
`just dev-frontend` (Vite on :5173, proxied to :8080).

## Rules

- No comments in Go or TypeScript function bodies; function docs at most 10
  lines (`.agents/rules/code-comments.md`).
- rela's architecture rules apply to the code here as well: consumer-side
  interfaces, constructors that reject nil, no per-row lookups on a list path,
  read-side ACL only through rela's visibility wrappers.
- Keep the binary name `rela-deck-postgres`. Deployments fetch it by name.

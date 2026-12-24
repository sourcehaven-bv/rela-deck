---
id: PLAN-CM672T
type: planning-checklist
title: 'Planning: Quick capture from the command palette'
started: "2026-12-24"
completed: "2026-12-24"
status: done
---

## Understanding

- [x] Problem/requirements clearly understood
- [x] Scope defined (what's in/out documented below)
- [x] Acceptance criteria documented with specific test scenarios

**Scope:**

In: `quick_entry.targets`, the palette (new, lists, pages, actions, capture),
create mode for `q`, `/quick` and the desktop popup, and form relation defaults
in create forms.

Out: parsing dates, people or labels from the text. The desktop Go code. The
rela server part, which is a separate change in sourcehaven-bv/rela.

**Acceptance Criteria:**

1. `task: buy milk` + Enter creates one item with the form and list defaults.
Test: composable and palette unit tests check the body of the create call.
2. Shift+Enter opens the full form with the text filled in. Test: palette test.
3. A refused create, a missing required field, a template relation, or defaults
that do not load or resolve open the form and keep the text. Test: one
composable test for each case.
4. A second Enter while saving creates nothing. Test: composable test with an
unresolved create.
5. An unknown prefix stays a search. Test: parser table and palette test.
6. A target shows only when the server offers the type and the workspace is not
read-only. Test: composable test.
7. Lists and pages come from the sidebar, actions only when the server offers
them, with the same confirm as the list header. Test: composable tests.
8. `q`, `/quick` and the popup capture without a prefix. In the popup a save and
Escape close the window. Test: keyboard and view tests.
9. A create form fills `has_default` relations and any other source wins. Test:
DynamicForm tests.
10. The config accepts `form`/`list` or `targets`, not both. Test: Go table.

## Research

- [x] ~~For larger features: run `/research` to create a structured research doc~~ (N/A: issue 520 holds the design decision)
- [x] ~~Searched for existing libraries that solve this problem~~ (N/A: the palette exists and is extended)
- [x] Checked codebase for similar patterns or reusable code
- [x] ~~Looked for reference implementations in other projects~~ (N/A: behaviour is fixed in issue 520)
- [x] Reviewed relevant rela concepts for prior art

**Research Doc:** N/A

**Existing Solutions:**

- `CommandPaletteModal.vue` has the search, the arrow keys and the focus rules.
- `quickAdd` in `KanbanView.vue` creates an item from one line of text.
- `useToolbarActions` runs the actions of a list header.
- `InlineCreateFormModal.vue` shows a create form in a dialog with a prefill
passed as a prop.
- `QuickEntryView.vue` loads the list assign defaults for a form.

## Approach

- [x] Technical approach chosen and documented
- [x] Approach builds on existing patterns (not reinventing)
- [x] Alternatives considered (document why rejected)
- [x] Dependencies identified (packages, APIs, types)

**Technical Approach:**

- Go: `QuickEntry.Targets` with the checks of the single form applied to each
target. `/_config` serves `targets` and repeats the first in `form`/`list`.
- `utils/capturePrefix.ts` splits `<prefix>: <text>` against known prefixes.
- `composables/useQuickCapture.ts` lists the available targets, gathers the
defaults, creates the item, or asks its host to open the form. The host owns it,
so closing the palette during a save loses neither result nor text.
- `composables/usePaletteEntries.ts` builds the groups New, Lists, Pages and
Actions for the typed text.
- `components/ui/CommandPalettePanel.vue` holds the input and the results. The
modal and `/quick` both use it.
- `composables/useActionRunner.ts` is the confirm, run and feedback part of
`useToolbarActions`, shared by both.
- DynamicForm reads `/_assign?form=` before it shows the fields. It fills only
relations that have no value from a template, a prefill or the URL.

**Sources of what the palette offers** (nothing is computed in the client):

- New: `inline_create` in `/_sidebar`, a type to form map the server fills only
for types this person may create.
- Lists and pages: `navigation` in `/_sidebar`, which the server already
filtered for this person. The Sidebar has loaded it, so this costs no request.
- Actions: `_actions['action:<id>'] === true` in a list response. The palette
reads one row per entity type, only for sidebar lists that declare
`toolbar_actions`, when it opens. The entity store caches the answer.

**Alternatives rejected:**

- Taking lists and pages from `/_config`: it serves every entry to everyone, so
the client would have to judge permissions.
- Passing the text to the form in the URL: it would land in the history.
- Filling form defaults after the form shows: a person could save without them.

**Files to modify:** `internal/dataentry/uiconfig/quickentry.go`,
`internal/dataentry/uiconfig/uiconfig.go`, `internal/dataentry/ui.go`; in
`frontend/src`: `api/assign.ts`, `types/config.ts`, `App.vue`, `Sidebar.vue`,
`DynamicForm.vue`, `CommandPaletteModal.vue`, `QuickEntryView.vue`,
`useKeyboardShortcuts.ts`, `useToolbarActions.ts`, the locales, and the new
files above.

## Security Considerations

- [x] Input sources identified (user input, config, external APIs)
- [x] Input validation approach defined (allowlist preferred over blocklist)
- [x] Security-sensitive operations identified (file access, auth, crypto)
- [x] Error handling doesn't leak sensitive information

**Assets:** the content and existence of entities, the right to create items and
run actions, and the text a person typed.

**Trust boundaries:** the browser to the rela API, where every read and write is
authorized; the operator config to the browser; the typed text to the page.

**Threats and mitigations:**

| Threat | Mitigation |
| --- | --- |
| Typed text runs as HTML | Vue text interpolation only, no `v-html` |
| Typed text changes a route or query | Text to create goes into a JSON body or a prop. A search sends the text as the encoded `q` of `/_search`, also when its prefix is unknown, so it can appear in the access log of the server. It never becomes a route or enters the browser history |
| A prefix such as `constructor` or `http` picks a target | Comparison with the list of configured prefixes; no match stays a search |
| Double Enter creates two items | A synchronous guard in the composable that owns the create |
| Item created in the wrong world or face | The body carries the page's world; a type that needs a chosen face opens the form |
| Item created without its list or owner | Capture saves only what the untouched form would save plus the text. A default that fails, or that the server leaves out, opens the form. Only for a user without an entity is the relation left empty, and a notice names it. That includes a fixed default that no longer exists: the client cannot tell it from `$user` |
| Typed text is lost | A form with typed text asks before it closes, also while it loads, and the browser asks before a reload. `/quick` waits at most 5 seconds for a running save and then asks. Text without a field in the form stays in a notice. Not covered: a reload while a capture is being saved, or leaving after that question while an item is being saved. If the server then refuses, the text is gone |
| A lost reply leads to a second item | The message says that the item may already exist, and the form stays open |
| Defaults reveal a hidden entity | The server leaves out a default this person cannot use; the client adds no lookup |
| The palette shows what a person may not use | Server-filtered sources only, see above; the server authorizes each call again |
| An action runs without its confirm | The palette uses the same runner as the list header |
| Late results move the highlight, so Enter runs something else | Search results are placed below; the highlight follows the entry, not its position |
| A config string becomes a script link | Hrefs must be same-origin paths (`safeInternalHref`) and go through the router |

**Input Sources & Validation:**

- Typed text: sent as a property value; the server validates it.
- Config: checked at load; unknown keys, bad prefixes and duplicates are refused.
- `/quick?new=<prefix>`: compared with the available targets, ignored otherwise.
It only opens a form.

**Security-Sensitive Operations:** creating an entity and running an action.
Both use the existing endpoints, which authorize the caller.

## Test Plan

- [x] Test scenarios documented for each acceptance criterion
- [x] Edge cases identified and documented
- [x] Negative test cases defined (invalid input, error conditions)
- [x] Integration test approach defined (not just unit tests)

**Test Scenarios:** listed with each acceptance criterion above.

**Edge Cases:** empty text after a prefix opens the form; a prefix in another
case; `http://x`; text with a second colon; a type without a title property; a
form with a required or conditional field; a target whose form another target
also uses; a workspace that turns read-only.

**Negative Tests:** `targets: []`, a prefix with a space, a duplicate prefix, an
unknown key, `form` with `targets`; a failed `/_assign`; a failed create.

**Integration:** a Playwright spec creates an item from the palette against the
real server.

## Risk Assessment

- [x] Technical risks assessed with mitigations
- [x] Security risks assessed (see Security Considerations)
- [x] Effort estimated (xs/s/m/l/xl)

**Risks:** the palette has many keyboard and focus tests; they stay unchanged
and must pass. Create forms now wait for one more request, only when a relation
has a default.

## Documentation Planning

- [x] User-facing docs identified (skip if internal refactor)
- [x] Docs-checklist will be created when entering implementation

**Documentation Impact:** the quick entry section of the data entry guide, which
lives in the rela repository.

## Design Review

- [x] Run `/design-review` before starting implementation
- [x] All critical/significant findings addressed in plan

**Design Review Findings:** RR-6GB79W, RR-1QMTSX, RR-SU3OB7, RR-GGTCLC,
RR-YLC47K, RR-YBF0YC, RR-15M7JR. The author did this review.

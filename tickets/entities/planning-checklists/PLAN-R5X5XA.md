---
id: PLAN-R5X5XA
type: planning-checklist
title: 'Planning: Create menu: stay on the page after a create (spaces[].after_create)'
started: "2026-12-16"
completed: "2026-12-16"
status: done
---

<!-- @managed: agent-workflow v1 -->

## Understanding

- [x] Problem/requirements clearly understood
- [x] Scope defined (what's in/out documented below)
- [x] Acceptance criteria documented with specific test scenarios

The request says the Create menu navigates to a full-page create form. It does
not: since TKT-GNKR5H it opens `InlineCreateFormModal`, and after a save it
opens the new entity's page. What is missing is the "stay on the page and
refresh" half of a section's `flow: modal`.

**Scope:** In: a per-space key `spaces[].after_create: open | stay` (rela PR),
served on `/_sidebar`, and both create entry points of a space honouring it: the
Create menu and the sidebar group "+". Out: a per-form or per-type setting (a
space is where the menu is configured; one type navigating while its sibling
stays would read as a bug, the argument rela makes for `SectionCreate.Flow`),
`quick_create` (no SPA consumer yet; it follows the key once it has one), a
full-page create form for the menu.

**Acceptance Criteria:**
1. `after_create: stay`: saving the dialog closes it, the route stays the same, the page's list shows the new row (through the server's change events), and a success toast names the new entity with an Open action that opens its page (e2e + Vitest).
2. Default or `after_create: open`: unchanged, the new entity's page opens (existing Vitest + e2e).
3. On an entity page (`pages:` with `entity_type:`) with `stay`, the new entity is linked to the page's entity before the refresh, so it appears in the tab (Vitest).
4. An unknown value fails config load with `spaces[<id>].after_create: ...` (rela Go test).
5. `/_sidebar` carries `"after_create": "stay"` when the current space sets `stay`; it carries no `after_create` for `open`, for an unset key, or without `spaces:` (rela Go test).
6. The sidebar group "+" (`items_create`) in a `stay` space stays too (Vitest).
7. When linking to the page entity fails, only the link error shows, no success toast (Vitest).

## Research

- [x] ~~For larger features: run `/research` to create a structured research doc~~ (N/A: small change)
- [x] ~~Searched for existing libraries that solve this problem~~ (N/A: UI wiring)
- [x] Checked codebase for similar patterns or reusable code
- [x] ~~Looked for reference implementations in other projects~~ (N/A)
- [x] Reviewed relevant rela concepts for prior art

**Research Doc:** N/A

**Existing Solutions:** `SpaceCreateMenu.vue` already hosts
`InlineCreateFormModal`. `EntityDetail.vue` `onCreated` (section `flow: modal`)
refetches its view and toasts when the row is not shown. The server sends
`entity:changed` for the new entity's type and, after the link, for both end
types of the relation, to every client including the creating one (rela
`internal/httpapi/watcher.go`); every page already refreshes on it.
`uiStore.showToast` takes an action (`usePiles.ts`).
`usePageCreateLink.linkCreated` links to the page entity.

## Approach

- [x] Technical approach chosen and documented
- [x] Approach builds on existing patterns (not reinventing)
- [x] Alternatives considered (document why rejected)
- [x] Dependencies identified (packages, APIs, types)

**Technical Approach:**

rela (separate PR and ticket):
- `dataentryconfig.Space.AfterCreate string yaml:"after_create"`, constants
`SpaceAfterCreateOpen = "open"`, `SpaceAfterCreateStay = "stay"`. Validation is
an allowlist: empty, `open` or `stay`; else `spaces[<id>].after_create: unknown
value "x" (want open or stay)`.
- `v1.SidebarResponse.AfterCreate string json:"after_create,omitempty"`: the
current space's value, set next to `Create`. Empty means open.
- `configedit` allowlist gains `spaces.[].after_create`. Docs: the spaces table
and a paragraph in `docs/data-entry.md`.

rela-deck:
- `SidebarData.after_create?: 'open' | 'stay'`; the space store keeps it
(`afterCreate`), reset on every `set`.
- `SpaceCreateMenu.vue`: the value is read when the dialog opens and kept
with `linkTo`, so a space switch while the dialog is open does not change the
outcome. `onCreated`: link first (unchanged). With `stay`: no navigation; when
the link held (or there was none), a success toast names the entity and has an
Open action that navigates as `open` would. With `open`: navigate as now. The
page refreshes through the server's `entity:changed` events; `linkCreated` keeps
its list invalidation. No local refresh path is added.
- `usePageCreateLink.linkCreated` returns whether the link held.
- `Sidebar.vue` group "+" `onCreated`: the same choice, through one shared
helper in a small composable, so both entry points behave the same.
- The component comment in `SpaceCreateMenu.vue` says the outcome depends on
`after_create:`.

Rejected: a per-form key (the form is shared by every place that creates the
type; a menu choice does not belong on it); a `ui.deck:` key keyed by space id
(duplicates the space list and needs cross-validation against rela's `spaces:`);
calling `router.go(0)` (loses unsaved state elsewhere on the page).

**Files to modify:** rela: `internal/dataentryconfig/space.go` (+test),
`pkg/apiwire/v1/responses.go`, `internal/httpapi/views_handler.go` (+test),
`internal/configedit/allowlist.go`, `docs/data-entry.md`. rela-deck:
`frontend/src/types/config.ts`, `frontend/src/stores/space.ts`,
`frontend/src/composables/usePageTabScope.ts`, a new
`frontend/src/composables/useAfterSpaceCreate.ts` (+test),
`frontend/src/components/common/SpaceCreateMenu.vue` (+test),
`frontend/src/components/sidebar/Sidebar.vue`, the i18n messages, an e2e spec,
`go.mod`/`go.sum` (rela bump).

## Security Considerations

- [x] Input sources identified (user input, config, external APIs)
- [x] Input validation approach defined (allowlist preferred over blocklist)
- [x] Security-sensitive operations identified (file access, auth, crypto)
- [x] Error handling doesn't leak sensitive information

**Threat model:**
- Input: `after_create` comes from app.yaml, written by the project owner or
the Configure editor (allowlisted key). Validated by an allowlist of two values.
The SPA treats anything but `stay` as `open`.
- The value changes only navigation after a create that the server already
authorized. It grants nothing: the create POST and the link POST are
re-authorized server-side as today.
- The value is the same for every principal of the space; it reveals nothing
about data. `/_sidebar` already exposes the space's config shape.
- Toast text is the new entity's title, rendered as text by the toast (no
v-html), so a title cannot inject markup.
- The refresh goes through the gated GET endpoints after the server's own
change event; a type the principal cannot read stays hidden (create does not
imply read). With `stay` the user is no longer sent to a page they may not be
able to read; the toast's Open action still goes there, as today.
- The key is editable in Configure through the `configedit` allowlist. It
affects only navigation in the UI.
- The toast title comes from the create response: the user's own input.

**Security-Sensitive Operations:** none new.

## Test Plan

- [x] Test scenarios documented for each acceptance criterion
- [x] Edge cases identified and documented
- [x] Negative test cases defined (invalid input, error conditions)
- [x] Integration test approach defined (not just unit tests)

**Test Scenarios:** AC1: Vitest on SpaceCreateMenu (no `router.push`,
`announceEntityChanged` called, toast) and an e2e spec on a list page in a space
with `after_create: stay`. AC2: existing tests keep passing. AC3: Vitest: link
awaited before the refresh. AC4/5: rela Go tests. AC6/7: Vitest.

**Edge Cases:** entity without a title (toast falls back to the id); the user
navigates while the dialog is open (stay means stay on whatever page is
current); "Create another" (unchanged: links, no close); a link that fails
(today's error toast, still no navigation).

**Negative Tests:** unknown value rejected at load; value on a space the
principal cannot enter never served.

## Risk Assessment

- [x] Technical risks assessed with mitigations
- [x] Security risks assessed (see Security Considerations)
- [x] Effort estimated (xs/s/m/l/xl)

**Risks:** Without a live event stream the page does not refresh after a stay
create; the app then already shows that the connection is lost, and the same
holds for every other change. Effort: s.

## Documentation Planning

- [x] User-facing docs identified (skip if internal refactor)
- [x] Docs-checklist will be created when entering implementation

**Documentation Impact:** rela `docs/data-entry.md` (spaces table and
`after_create:` paragraph contrasting it with a section's `flow:`, the
`/_sidebar` field list, the entity-page "created from the Create menu"
paragraph), in the rela PR, since rela owns the key and its docs.

## Design Review

- [x] Run `/design-review` before starting implementation
- [x] All critical/significant findings addressed in plan

**Design Review Findings:** RR-1MS1QI, RR-GXAVWO, RR-A0P5YO (significant,
addressed); RR-NE4UWC, RR-O7MWOU, RR-P8LZCZ, RR-8GBXXT, RR-7EIMQO, RR-H1ZB0Z
(addressed); RR-BCFPEZ (deferred); RR-V0UB8E, RR-AT48BZ (wont-fix).

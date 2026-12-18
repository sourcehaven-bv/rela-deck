---
id: PLAN-LS15DW
type: planning-checklist
title: 'Planning: Hide empty fields in a properties section'
started: "2026-12-16"
status: done
---

<!-- @managed: agent-workflow v1 -->

## Understanding

- [x] Problem/requirements clearly understood
- [x] Scope defined (what's in/out documented below)
- [x] Acceptance criteria documented with specific test scenarios

**Scope:**
In: a `hide_empty_fields` key on a `display: properties`, `source: entry`
view section; the entity page hides empty fields in both the read-only
(PropertyDisplay) and inline-edit (SectionEditForm) paths; a per-browser
"Show empty fields" toggle; config docs.
Out: properties sections on a collection source, list/cards rows, side
panels, the edit form (FormView), the Configure editor UI for the key.

**Acceptance Criteria:**
1. Entry properties section with `hide_empty_fields: true`: unset, blank and
   empty-list fields are not rendered; set fields are. (unit + e2e)
2. The toggle shows the hidden fields and hides them again; the choice
   survives a reload. (unit + e2e)
3. The edit form of the same entity shows every field the reader may see.
   (e2e)
4. Config load refuses the key on another display, another source, or in a
   form side panel. (Go validate tests in rela)
5. A field that `visible:` redacts is hidden exactly like an unset field.
   (unit)
6. The view response's `hide` carries `empty_fields` for such a section and
   not otherwise. (Go handler test in rela)

## Research

- [x] ~~For larger features: run `/research` to create a structured research doc~~ (N/A: small feature on existing patterns)
- [x] Searched for existing libraries that solve this problem
- [x] Checked codebase for similar patterns or reusable code
- [x] Looked for reference implementations in other projects
- [x] Reviewed relevant rela concepts for prior art

**Research Doc:** N/A

**Existing Solutions:**
- No library needed; this is a filter over the section's fields.
- rela `hide_empty` on sections (TKT-JT101B) and on dashboard cards: same
  naming and validation style (`internal/dataentryconfig/validate.go`
  `validateSectionHideEmpty`). `hide_type`/`hide_id` show how a presentation
  key reaches the wire (`sectionHide`, `v1.ViewSection.Hide`).
- `isDenseEmpty` (`frontend/src/widgets/viewRouting.ts`) is the existing
  emptiness test for cells; the new test extends it with blank strings and
  lists of blanks.
- `useKanbanCollapse` is the pattern for a per-browser view preference in
  localStorage.
- Server already drops an entry properties section whose fields are all
  redacted (`allFieldsRedacted`).
- Similar UIs (Jira, Notion, Linear) hide empty fields behind a "Show N
  empty fields" control on the detail panel.

## Approach

- [x] Technical approach chosen and documented
- [x] Approach builds on existing patterns (not reinventing)
- [x] Alternatives considered (document why rejected)
- [x] Dependencies identified (packages, APIs, types)

**Technical Approach:**
rela (separate PR, its own ticket):
- `ViewSection.HideEmptyFields bool` (`hide_empty_fields`).
- Validation: refused unless `display: properties` and `source: entry`;
  refused in a form side panel.
- `SectionData` carries it; `v1.ViewSection.Hide` gains `empty_fields`
  (`v1.SectionHideEmptyFields`).
- `hide_empty` refused on `source: entry` names `hide_empty_fields`.
- Docs: `docs/data-entry.md` key table and a "Hiding empty fields"
  subsection; `docs/data-entry/api-reference.md` wire field.

rela-deck:
- `utils/emptyFields.ts`: `isEmptyFieldValue(value)` and a pure helper that
  returns the hidden field keys (`property` or `relation:<name>`). A field
  is empty when its value is null/undefined/blank string/empty list/list of
  blank strings, or when the property is in `_redacted`. Not empty: a file
  field with attachments, an inaccessible (git-crypt) field, a field with
  property comments, a required field the reader may write. A relation
  field is empty when it has no targets.
- `composables/useShowEmptyFields.ts`: one boolean in localStorage
  (`rela:show-empty-fields`), default false.
- The flag is read from the view response (`section.hide` contains
  `empty_fields`), never from the config, because sections are dropped per
  reader.
- EntityDetail keeps one sticky set of field keys per served entity, reset
  when the served entity changes. A field shown because it had a value joins
  it, so a field cleared in inline edit does not vanish. Fields revealed only
  by the toggle do not join it.
- PropertyDisplay gets the filtered list. SectionEditForm gets the full list
  plus a `hiddenProperties` set that filters only its rendered rows, so
  autosave watches every field. Routing, heading suppression and the `:key`
  use the unfiltered fields.
- Below the fields, a toggle button: "Show N empty fields" / "Hide empty
  fields", N = fields hidden now. When every field is hidden, a muted
  "No values" line sits above it.
- Bump the rela pin once the rela PR merges.

**Alternatives rejected:**
- Filtering on the server: the toggle would need a second request, and the
  inline edit form would lose the fields for the session.
- Treating redacted fields as set: the page shows a redacted field as
  "Empty" today, so keeping it while hiding unset fields would newly tell
  them apart on screen.
- A per-section toggle state: a reader who wants every field would toggle
  each section on each page.

**Files to modify:**
rela: `internal/dataentryconfig/config.go`, `validate.go` (+ test),
`internal/dataentry/sections.go`, `views_handler.go` (+ test),
`internal/apiwire/v1/responses.go`, `docs/data-entry.md`,
`docs/data-entry/api-reference.md`.
rela-deck: `frontend/src/api/views.ts`, `utils/emptyFields.ts` (+ test),
`composables/useShowEmptyFields.ts` (+ test),
`components/entity/ShowEmptyFieldsToggle.vue`,
`components/entity/EntityDetail.vue` (+ test), i18n `en.json`/`nl.json`,
`types/config.ts`, `e2e/tests/view-section-hide-empty-fields.spec.ts`,
page object, `go.mod` pin.

## Security Considerations

- [x] Input sources identified (user input, config, external APIs)
- [x] Input validation approach defined (allowlist preferred over blocklist)
- [x] Security-sensitive operations identified (file access, auth, crypto)
- [x] Error handling doesn't leak sensitive information

**Input Sources & Validation:**
- `app.yaml` (operator, trusted): a bool, allowed only on an allowlisted
  display/source pair; anything else is refused at load with the view and
  section index.
- View response: already row-gated and redacted for the reader.
- localStorage value: parsed as exactly `"true"`; anything else is false.

**Security-Sensitive Operations:**
None. Presentation only. The hide decision for a redacted field depends on
`_redacted` (already on the wire), never on its value, so no new oracle on
hidden values. See the ticket's threat model.

## Test Plan

- [x] Test scenarios documented for each acceptance criterion
- [x] Edge cases identified and documented
- [x] Negative test cases defined (invalid input, error conditions)
- [x] Integration test approach defined (not just unit tests)

**Test Scenarios:**
See Acceptance Criteria; each lists its test layer.

**Edge Cases:**
- `false`, `0`: shown. `""`, `"  "`, `[]`, `[""]`, null: hidden.
- Every field empty: section heading stays, only the toggle shows.
- File field with attachments but no property value: shown.
- Redacted field holding a value: hidden, same as unset.
- Git-crypt inaccessible field: shown with its lock.
- Field cleared inline: stays on screen until the entity changes.
- Corrupt localStorage value: treated as false.

**Negative Tests:**
- Config with the key on `display: list`, on `source: tasks`, and in a side
  panel: load fails.

## Risk Assessment

- [x] Technical risks assessed with mitigations
- [x] Security risks assessed (see Security Considerations)
- [x] Effort estimated (xs/s/m/l/xl)

**Risks:**
- Fields jumping while editing: mitigated by the sticky shown set.
- Comment popover flip index uses the field index: pass the filtered list.
- Effort: m.

## Documentation Planning

- [x] User-facing docs identified (skip if internal refactor)
- [x] Docs-checklist will be created when entering implementation

**Documentation Impact:**
- [x] docs/data-entry.md (in rela) - new section key
- [x] docs/data-entry/api-reference.md (in rela) - wire field

## Design Review

- [x] Run `/design-review` before starting implementation
- [x] All critical/significant findings addressed in plan

**Design Review Findings:** RR-UV2N4S, RR-DVSRK5, RR-1MWYVS, RR-93LS4B,
RR-A4CSWE, RR-P5HUW8, RR-A4LXYW, RR-L26N1Y, RR-SAJOAC, RR-FYQTAJ (all
addressed in this plan).

# Release screens

A release binding attaches the editor, review and publication components to
existing page tabs. Declare the tabs in `pages` as usual, including their
permissions and scopes. Other tabs keep their standard Deck renderer. Each
root type can bind one page. The editor, review and each publication tab are
optional. Every configuration uses the version binding.

The example below uses names chosen for a policy project. Replace each value
with the matching tab, face, copy, relation, entity or property in your project.

```yaml
ui:
  deck:
    entity_pages:
      policy:
        release:
          page: policies
          editor: edit
          versions:
            draft: working
            review: submitted
            approved: adopted
            number: edition
            snapshot: submit_policy
            approve: adopt_policy
          review:
            tab: assessment
            requests: assessment
            recipients: person
            relation: assesses
            prefix: 'REQ-'
            record: policy_id
            number: edition
            recipient: reviewer_id
            name: reviewer_name
            subject: title
            state: verdict
            deadline: due
            message: invitation
            display: full_name
            invitable: available
            initial: pending
            steps:
              - { when: created, label: Submitted }
              - { when: review, label: In review }
              - { when: approved, label: Adopted }
            decisions:
              - { value: accepted, label: Accept, status: Accepted, positive: true }
              - { value: question, label: Ask, status: Question, comment: true }
          publications:
            website:
              entity: notice
              relation: describes
              prefix: 'NOTICE-'
              world: public
              selection: proposal
              published: released
              state: status
              online: visible
              record: policy_id
              number: edition
              payload: content
              publish: publish_notice
              withdraw: withdraw_notice
              title: Public policies
              fields:
                - { property: title, required: true }
                - { property: summary, default: true }
                - { property: contact }
```

## Faces and history

Use SQLite or PostgreSQL. Serve the editable face in the default world.
Set `versions.atomic: true` with a Rela server supporting snapshot copies.
Give the review copy a `snapshot: {sequence: revision}` setting and the
approval copy `snapshot: {}`. Restrict both faces to guarded copies.
The operator can also assign `versions.tab` to an independent comparison
tab. The version selector and review screen share VersionComparison.

After autosave, Deck submits the previous sequence to the copy endpoint.
Rela calculates the next sequence from the target and captures history in
the same transaction. The response includes the sequence, history version
and reference. Reserve the review face for this one snapshot copy and
retain the history. Deck enumerates copies of that definition in timeline
order and checks the edition when opening each snapshot. A concurrent
writer must refresh before retrying.

For a legacy deployment without atomic snapshots, leave atomic unset. The
older workflow sets the draft sequence and waits for history to catch up.
Use a guarded copy and a background tag trigger on that deployment.

## Review and publication

Each review request links to the original record through an identity-scoped
relation and stores the record ID and integer edition. Request IDs combine
the configured prefix, record ID, edition and recipient ID with hyphens.
Use a dedicated request type per workflow for unambiguous inbox links.
Only records whose configured `invitable` property is explicitly true appear
in the invitation picker. The recipient ID must identify the user or team
in the notification flow.
The reviewer must be able to update their own decision property. Configure
Rela transitions for the action values. Deck intersects decisions with the
allowed transitions from the API. A decision with `comment: true` requests
a comment first. Enable comments on the root type. Set `review.reference` to a string property for the historical
reference, for example `P-1@submitted#6`. Use an immutable request binding
and check the reference with `rela.get_version(ref)` on approval. Version
anchors store a history number and property. Legacy comments with an
edition prefix remain readable. Set `versions.review_world` to serve the
review face to people who cannot open the editor. Limit their readable
fields and faces through the ACL.

Step labels can use `draft`, `created`, `review`, `approved` and
`decision:<value>`. A matching decision step takes priority while the
version is open. The approval button follows the server's copy offer.
Rela evaluates guards at invocation and returns any violations to Deck.

## Optional website publication

For internal approval only, omit `release.publications` and the corresponding
page tabs. Keep the version and approval copies. A new internal project
needs no delivery flow, website projection, publication state or publisher
permissions. For an existing site, withdraw any live content through the
publisher before retiring the integration. Removing a tab does not withdraw
content or revoke API access.

Each destination uses a separate publication ID formed from its prefix
and the root ID. The selection face stores its face name in the state field.
The payload is a JSON string containing selected key, label and value
triples. Only allowlisted fields appear. Defaults apply to the first
selection. Required fields stay enabled and must have values.

Enforce the allowlist, required fields and equality to approved content in
the publish copy's server guard. The withdraw copy must clear the public
payload and set an offline state. Grant the site reader only the published
face and the named world. A successful copy confirms Rela state. Delivery
and build status belong to the external publisher.

The Deck server checks local app.yaml and schema.yaml bindings at startup.
The UI configuration validator checks structure on reload. Test permissions,
flow scripts, copy guards and delivery with the actual deployment identities.

## Publishing related fields

Set `release.versions.dependencies` to a string property on the root
(e.g. `koppelingen`). Deck records the linked values there as JSON keyed by
relation, target ID and property. Use `relations: {verwerkt_door: replace}`
on both the snapshot and approval copies to preserve membership. Configure
the destination under `release.publications.<tab>` as in this example.

```yaml
relations:
  - relation: verwerkt_door
    target: organisatie
    label: Verwerkers
    world: work
    face: approved
    available: beschikbaar
    mode: tracked
    fields:
      - { property: naam, label: Naam, default: true }
      - { property: land, label: Land, requires_review: true }
      - { property: vestiging, label: Vestiging, mode: snapshot }
      - { property: email, label: E-mail, mode: live }
```

The world must resolve to the specified target face. The optional
availability property must be true when configured. Changes to membership
require a new version and approval. Use these modes per relation or field.

| Mode              | Effect on a selected field                                                  |
| ----------------- | --------------------------------------------------------------------------- |
| tracked (default) | Show the change and use the new value on explicit publication.              |
| snapshot          | Keep the published value until an editor refreshes snapshots and publishes. |
| live              | A project flow updates the selected value on the published face.            |

Set `requires_review` for changes that need another approval. This is
incompatible with live updates. Missing or inaccessible targets block
publication in Deck. Editors can still withdraw the public record.

## Server projections and delivery

With `projection: true`, the selection payload is an ordered JSON array
of keys. The publish copy resolves the values. Deck checks its server
preview against the visible proposal and submits the preview as a write
precondition. The published payload contains only key, label and value
triples. See the Rela snapshot copy configuration for the capture, verify
and render stages. The startup check compares the render policy to the
destination bindings.

Set `inbox` to a list ID and `impact_world` to an editor-only world that
serves the published record, approved root and related sources. Set
`relations[].inverse` to the inverse of the projection index edge.
PublicationInbox uses these edges for the impact panel and batches its
page reads. Access to every type and world is checked by Rela.

Set `delivery` to the receipt entity type and `receipt` to its ID. Give
the integration identity write access and editors read access. The
receipt stores status, build, release, checked and confirmed. Confirmed
is a JSON object keyed by publication ID, containing version and the
SHA-256 digest of the ordered JSON array of [key, label, value] tuples.
An absent, unreadable or stale receipt means delivery is unknown.

The local adapter authenticates to Slipway and checks the active release
against its local content snapshot. Production deployments should send a
receipt per release or expose the same mapping from the delivery service.
Use a separate integration identity for receipts in production.

Live changes require a project flow. Follow only the inverse dependency
edges and patch selected live fields using an expected version token.
Configure the behaviour when a source becomes unavailable. Withdrawal
clears the public record. Omission removes the affected fields. Blocking
keeps the previous release and requires intervention. Retention also
keeps the previous data. A missing or unreadable source blocks new releases.
The demo restricts hard deletion. For deployments that permit deletion,
retain an independent dependency index or require withdrawal before delete.

## Finalizing without approval

Set `versions.approve_without_review` to an additional review-to-approved
copy. Keep the regular copy's review validation. Use the same relation
replacement and snapshot configuration on both copies and give the extra
copy a separate server permission. In an atomic project use the verify
projection with the version number as its sequence. Deck sends that number
as a precondition. Grant the additional permission only to roles allowed
to make this decision. Rela records the invoked definition in history.

A complete review requires at least one request and a positive decision
on every matching request. Until then only the additional action is
offered, with a warning and confirmation. A normal approval still invokes
the validated copy. This does not publish to any destination.

When several register types share a request type, set `review.record_type`
to a string property holding the root entity type. Leave that setting off
for at most one legacy register with untyped requests. An editor can add
linked fields with `editor_relations`. Set each relation's `section` to a
view heading, supply `relation`, `target`, `face` and `label`, and declare
replacement on the snapshot and approval copies. Include any linked data
reviewers should see in the snapshot projection.

## Conditional forms

Set `release.form` to an existing form for the same entity type. Its field
and step conditions apply to editing and reading revisions. The editor uses
the view for section order and widgets. Configure extra `rules` for row
cells, list selections and inferred switches. Use `notices` under the
release binding for guidance in a section. Expressions use
`form` for current answers and `entity` for list lengths. In a row, both
refer to that row. A selection matches one exact item in a list.

```yaml
rules:
  recipients:
    visible_when: 'form.shared == true'
    required_when: 'true'
  other:
    selected: { property: purposes, value: Other }
  actions:
    cells:
      residual:
        position: 1
      advice:
        position: 2
        visible_when: "form.residual == 'High'"
        required_when: 'true'
notices:
  - section: Assessment
    when: 'entity.actions >= 2'
    text: Check how the actions interact.
```

An unanswered switch can use `default_checked: true` or `default_from`
with a populated list or relation. Explicit false takes precedence.
Ordered cell `suggestions` contain a `when` expression and a string
`value`. A changed suggestion can fill an empty cell. Users can override it.

Autosave retains inactive answers. The version reader evaluates each
snapshot independently and omits inactive values. Existing links remain
editable until cleared. Required checks run when the editor creates a
version. To enforce the same checks for API callers, attach validation
rules to the snapshot copy guard. Visibility does not restrict API access
or determine which fields a publication exports.

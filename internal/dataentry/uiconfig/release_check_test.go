package uiconfig

import (
	"context"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestReleaseProject(t *testing.T) {
	const app = `pages:
  policy:
    entity_type: policy
    tabs: [{id: edit, detail: true}]
ui:
  deck:
    entity_pages:
      policy:
        release:
          page: policy
          editor: edit
          versions: {draft: work, review: submitted, approved: final, number: revision, snapshot: send, approve: adopt}
`
	const schema = `entities:
  policy:
    properties: {revision: {type: integer}}
    faces: {work: {}, submitted: {}, final: {}}
copies:
  send: {from: policy@work, to: policy@submitted}
  adopt: {from: policy@submitted, to: policy@final}
`
	dir := t.TempDir()
	if err := os.WriteFile(filepath.Join(dir, "schema.yaml"), []byte(schema), 0600); err != nil {
		t.Fatal(err)
	}
	for _, tc := range []struct{ from, to, want string }{
		{"", "", ""},
		{"editor: edit", "editor: missing", "missing editor tab"},
		{"review: submitted", "review: bad", "unknown face"},
		{"number: revision", "number: bad", "unknown property"},
		{"approve: adopt", "approve: bad", "expected copy"},
		{"snapshot: send", "snapsot: send", "snapsot"},
		{"approved: final", "approved: submitted", "duplicate version face"},
	} {
		body := strings.Replace(app, tc.from, tc.to, 1)
		if err := os.WriteFile(filepath.Join(dir, "app.yaml"), []byte(body), 0600); err != nil {
			t.Fatal(err)
		}
		err := CheckReleaseProject(context.Background(), dir)
		if tc.want == "" && err != nil || tc.want != "" && (err == nil || !strings.Contains(err.Error(), tc.want)) {
			t.Errorf("replace %q: want %q, got %v", tc.from, tc.want, err)
		}
	}
}

func TestPublicationNeedsAllowlist(t *testing.T) {
	p := PublicationBinding{Entity: "pub", World: "site", Relation: "of", Title: "Public", Online: "live", Selection: "proposal", Published: "public", Publish: "send", Withdraw: "remove", Record: "record", State: "state", Payload: "data", Number: "number"}
	if p.validate() == nil {
		t.Error("empty field list accepted")
	}
	p.Fields = []PublicationField{{Property: "title", Required: true}}
	if err := p.validate(); err != nil {
		t.Fatal(err)
	}
	p.Fields = append(p.Fields, PublicationField{Property: "title"})
	if p.validate() == nil {
		t.Error("duplicate field accepted")
	}
}

func TestRelationPublication(t *testing.T) {
	l := PublicationRelation{Relation: "processor", Label: "Processor", Target: "org", Face: "public", World: "site", Fields: []RelatedField{{PublicationField: PublicationField{Property: "country"}, Label: "Country", RequiresReview: true}}}
	if err := l.validate(); err != nil {
		t.Fatal(err)
	}
	l.Mode = "live"
	if l.validate() == nil {
		t.Fatal("automatic publication of review-sensitive field allowed")
	}
	l.Fields[0].Mode = "tracked"
	if err := l.validate(); err != nil {
		t.Fatal(err)
	}
	l.Fields[0].Mode = "typo"
	if l.validate() == nil {
		t.Fatal("unknown mode accepted")
	}
	l.Fields = nil
	if l.validate() == nil {
		t.Fatal("missing allowlist accepted")
	}
}

func TestReviewAndOptionalPublication(t *testing.T) {
	const app = `forms:
  details: {entity_type: policy}
pages:
  policy:
    entity_type: policy
    tabs: [{id: edit}, {id: review}, {id: site}]
ui:
  deck:
    entity_pages:
      policy:
        release:
          page: policy
          editor: edit
          form: details
          rules:
            items:
              cells:
                answer: {required_when: 'true'}
          editor_relations:
            - {relation: owns, label: Owner, target: company, face: final, section: Owners}
          versions: {draft: work, review: submitted, approved: final, number: revision, snapshot: send, approve: adopt, approve_without_review: override, atomic: true, review_world: reviews, dependencies: links}
          review:
            tab: review
            requests: request
            relation: checks
            recipients: person
            prefix: REQ-
            record: source
            number: revision
            recipient: reviewer
            name: name
            subject: title
            message: message
            deadline: deadline
            state: state
            display: name
            invitable: active
            initial: open
            reference: ref
            record_type: kind
            status_type: adoption
            status_prefix: DONE-
            decisions: [{value: yes, label: Accept, status: Accepted, positive: true}]
            steps: [{when: created, label: Created}, {when: approved, label: Accepted}]
`
	const site = `          publications:
            site:
              entity: page
              title: Website
              world: public
              relation: about
              prefix: WEB-
              selection: selection
              published: public
              publish: publish
              withdraw: withdraw
              state: state
              record: source
              number: revision
              payload: payload
              online: online
              projection: true
              fields: [{property: title}]
              relations:
                - relation: owns
                  label: Owner
                  target: company
                  face: final
                  world: public
                  available: active
                  mode: tracked
                  fields: [{property: name, label: Name}]
`
	const schema = `entities:
  policy:
    properties:
      title: {}
      revision: {}
      links: {}
      items: {rows: {fields: {answer: {}}}}
    faces: {work: {}, submitted: {}, final: {}}
  person: {properties: {name: {}, active: {}}}
  request: {properties: {source: {}, revision: {}, reviewer: {}, name: {}, title: {}, message: {}, deadline: {}, state: {}, ref: {}, kind: {}}}
  adoption: {properties: {revision: {}}}
  page: {properties: {state: {}, source: {}, revision: {}, payload: {}}, faces: {selection: {}, public: {}}}
  company: {properties: {name: {}, active: {}}, faces: {final: {}}}
relations:
  owns: {from: [policy], to: [company], scope: content}
  checks: {from: [request], to: [policy]}
  about: {from: [page], to: [policy]}
worlds: {reviews: {}, public: {}}
copies:
  send: {from: policy@work, to: policy@submitted, relations: {owns: replace}, snapshot: {sequence: revision}}
  adopt: {from: policy@submitted, to: policy@final, relations: {owns: replace}, guard: {permission: approve, validations: [checked]}}
  override: {from: policy@submitted, to: policy@final, relations: {owns: replace}, guard: {permission: urgent}}
  withdraw: {from: page@selection, to: page@public}
  publish:
    from: page@selection
    to: page@public
    snapshot:
      stage: render
      projection:
        source: policy@final
        baseline: links
        record: source
        number: revision
        payload: payload
        prefix: WEB-
        fields: [{property: title}]
        links:
          - relation: owns
            target: company
            face: final
            available: active
            fields: [{property: name, label: Name, mode: tracked}]
`
	dir := t.TempDir()
	for _, tc := range []struct{ old, new, want string }{
		{"", "", ""}, {"permission: urgent", "permission: approve", "separate permission"},
		{"sequence: revision", "sequence: other", "snapshot.sequence"},
		{"answer: {}", "other: {}", "unknown cell"},
		{"stage: render", "stage: capture", "render projection"},
		{"mode: tracked", "mode: live", "mismatched policy"},
		{"baseline: links", "baseline: title", "projection disagrees"},
		{"scope: content", "scope: identity", "content"},
	} {
		body := strings.Replace(schema, tc.old, tc.new, 1)
		if err := os.WriteFile(filepath.Join(dir, "schema.yaml"), []byte(body), 0600); err != nil {
			t.Fatal(err)
		}
		for _, cfg := range []string{app, app + site} {
			if cfg == app && tc.old != "" {
				continue
			}
			if err := os.WriteFile(filepath.Join(dir, "app.yaml"), []byte(cfg), 0600); err != nil {
				t.Fatal(err)
			}
			err := CheckReleaseProject(t.Context(), dir)
			if (tc.want == "" && err != nil) || (tc.want != "" && (err == nil || !strings.Contains(err.Error(), tc.want))) {
				t.Fatalf("%s: expected %q, got %v", tc.old, tc.want, err)
			}
		}
	}
}

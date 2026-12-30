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

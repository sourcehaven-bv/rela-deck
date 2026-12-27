package dataentry

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"reflect"
	"strings"
	"testing"

	"gopkg.in/yaml.v3"

	"github.com/Sourcehaven-BV/rela-deck/internal/dataentry/uiconfig"
	v1 "github.com/Sourcehaven-BV/rela/pkg/apiwire/v1"
	"github.com/Sourcehaven-BV/rela/pkg/uihost"
	"github.com/Sourcehaven-BV/rela/pkg/uihost/uiconf"
)

func configFrom(t *testing.T, doc string) *uiconf.Config {
	t.Helper()
	var cfg uiconf.Config
	if err := yaml.Unmarshal([]byte(doc), &cfg); err != nil {
		t.Fatal(err)
	}
	return &cfg
}

func serveConfig(t *testing.T, cfg *uiconf.Config, method string) *httptest.ResponseRecorder {
	t.Helper()
	c := configRoute{
		state: func() uihost.Snapshot {
			return uihost.Snapshot{Config: cfg, APIConfig: func(*http.Request) v1.Config {
				return v1.Config{App: v1.AppConfig{Name: "api part"}}
			}}
		},
	}
	w := httptest.NewRecorder()
	c.serve(w, httptest.NewRequest(method, "/api/v1/_config", http.NoBody))
	return w
}

// TestConfigRoute_AddsUIKeys pins that `_config` serves the API part as
// httpapi built it plus the UI's quick_entry and about, and drops an about
// link that fails the load-time rule.
func TestConfigRoute_AddsUIKeys(t *testing.T) {
	cfg := configFrom(t, "ui: {deck: {quick_entry: {form: f, list: l, shortcut: Alt+F2}, "+
		"about: {version: v1, links: [{label: Help, url: /help}, {label: Bad, url: 'javascript:x'}]}}}\n")
	w := serveConfig(t, cfg, http.MethodGet)
	if w.Code != http.StatusOK {
		t.Fatalf("status = %d: %s", w.Code, w.Body.String())
	}
	if got := w.Header().Get("Content-Type"); got != "application/json" {
		t.Errorf("Content-Type = %q", got)
	}
	if got := w.Header().Get("Cache-Control"); got != "no-cache, no-store, must-revalidate" {
		t.Errorf("Cache-Control = %q", got)
	}
	var got v1.Config
	if err := json.Unmarshal(w.Body.Bytes(), &got); err != nil {
		t.Fatal(err)
	}
	want := v1.AppConfig{
		Name:       "api part",
		QuickEntry: &v1.QuickEntry{Form: "f", List: "l", Shortcut: "Alt+F2"},
		About:      &v1.AppAbout{Version: "v1", Links: []v1.AppAboutLink{{Label: "Help", URL: "/help"}}},
	}
	if !reflect.DeepEqual(got.App, want) {
		t.Errorf("app = %+v, want %+v", got.App, want)
	}
}

// TestConfigRoute_WireShape pins the JSON of quick_entry and about, which
// the SPA reads (frontend/src/types/config.ts).
func TestConfigRoute_WireShape(t *testing.T) {
	w := serveConfig(t, configFrom(t, "ui: {deck: {quick_entry: {form: f}, about: {version: v1}}}\n"), http.MethodGet)
	body := w.Body.String()
	for _, frag := range []string{`"quick_entry":{"form":"f"}`, `"about":{"version":"v1"}`} {
		if !strings.Contains(body, frag) {
			t.Errorf("body lacks %s: %s", frag, body)
		}
	}
	w = serveConfig(t, configFrom(t, "ui: {deck: {quick_entry: {shortcut: Alt+F2, "+
		"targets: [{prefix: task, form: f, list: l}, {prefix: idea, form: g}]}}}\n"), http.MethodGet)
	want := `"quick_entry":{"form":"f","list":"l","shortcut":"Alt+F2",` +
		`"targets":[{"prefix":"task","form":"f","list":"l"},{"prefix":"idea","form":"g"}]}`
	if !strings.Contains(w.Body.String(), want) {
		t.Errorf("body lacks %s: %s", want, w.Body.String())
	}
	w = serveConfig(t, configFrom(t, "version: '1'\n"), http.MethodGet)
	if strings.Contains(w.Body.String(), "quick_entry") || strings.Contains(w.Body.String(), `"about"`) {
		t.Errorf("unset keys served: %s", w.Body.String())
	}
}

func TestConfigRoute_Errors(t *testing.T) {
	if w := serveConfig(t, configFrom(t, ""), http.MethodPost); w.Code != http.StatusMethodNotAllowed {
		t.Errorf("POST status = %d", w.Code)
	}
	w := serveConfig(t, configFrom(t, "ui: {deck: {quick_entry: [a]}}\n"), http.MethodGet)
	if w.Code != http.StatusInternalServerError || w.Header().Get("Content-Type") != "application/problem+json" {
		t.Errorf("undecodable quick_entry = %d %q", w.Code, w.Header().Get("Content-Type"))
	}
	if strings.Contains(w.Body.String(), "quick_entry") {
		t.Errorf("500 leaks the cause: %s", w.Body.String())
	}
}

// TestConfigRoute_Deck pins the JSON of the display settings, which the SPA
// reads (frontend/src/types/deck.ts), and that a checklist the dashboard or
// the schema does not support, and an entity page of an unknown type, are left
// out while the rest is served.
func TestConfigRoute_Deck(t *testing.T) {
	cfg := configFrom(t, "ui:\n  deck:\n    boards: {work: {hide_card_ids: true, add_label: Add task}}\n"+
		"    lists: {todos: {listed_groups_only: true, hide_checkboxes: true, plain_links: true}}\n    font_scale: 1.07\n    hide_changes: true\n"+
		"    entity_pages: {crm.todo: {compact_header: true, single_column: true, subtle_body_heading: true, icon_bar: true}, gone: {compact_header: true}}\n    dot_colors: {red: \"#F64644\"}\n"+
		"    forms: {new_todo: {template_label: Soort}}\n    checklists:\n"+
		"      - {dashboard: mine, list: todos, property: status, done: done, date: due}\n"+
		"      - {list: todos, property: status, done: done}\n"+
		"      - {dashboard: mine, list: todos, property: status, done: nope}\n"+
		"      - {dashboard: gone, list: todos, property: status, done: done}\n")
	var api v1.Config
	if err := json.Unmarshal([]byte(`{"dashboards":{"mine":{"cards":[`+
		`{"list":"todos","display":"table","columns":[{"property":"due"}]}]}},`+
		`"lists":{"todos":{"group_by":{"property":"status","groups":[{"value":"done"}]}}}}`), &api); err != nil {
		t.Fatal(err)
	}
	c := configRoute{state: func() uihost.Snapshot {
		return uihost.Snapshot{
			Config:    cfg,
			APIConfig: func(*http.Request) v1.Config { return api },
			Schema: func() uihost.SchemaSummary {
				return uihost.SchemaSummary{EntityTypes: []string{"crm.todo", "todo"}, Properties: []uihost.PropertySummary{
					{Name: "status", Values: []string{"open", "done"}},
				}}
			},
		}
	}}
	w := httptest.NewRecorder()
	c.serve(w, httptest.NewRequest(http.MethodGet, "/api/v1/_config", http.NoBody))
	var got struct {
		Deck json.RawMessage `json:"deck"`
	}
	if err := json.Unmarshal(w.Body.Bytes(), &got); err != nil {
		t.Fatal(err)
	}
	want := `{"boards":{"work":{"hide_card_ids":true,"add_label":"Add task"}},"entity_pages":{"crm.todo":{"compact_header":true,"single_column":true,"subtle_body_heading":true,"icon_bar":true}},` +
		`"dot_colors":{"red":"#F64644"},"forms":{"new_todo":{"template_label":"Soort"}},` +
		`"checklists":[{"dashboard":"mine","list":"todos","property":"status","done":"done","date":"due"}],` +
		`"lists":{"todos":{"listed_groups_only":true,"hide_checkboxes":true,"plain_links":true}},"font_scale":1.07,"hide_changes":true}`
	if string(got.Deck) != want {
		t.Errorf("deck = %s, want %s", got.Deck, want)
	}
}

// TestConfigRoute_CardLayout pins the JSON of the card layout and the markers,
// and that an entry that does not fit the board or the schema is left out
// while the board keeps its other settings.
func TestConfigRoute_CardLayout(t *testing.T) {
	cfg := configFrom(t, "ui:\n  deck:\n    boards:\n"+
		"      good: {card_footer: [assigned, comments], card_avatar: photo}\n"+
		"      bad: {hide_card_ids: true, card_footer: [gone], card_avatar: photo}\n"+
		"    types: {project: {marker: mark}, gone: {marker: mark}, task: {marker: photo}}\n")
	var api v1.Config
	card := `{"card":{"fields":[{"relation":"assigned"},{"comments":true}]}}`
	if err := json.Unmarshal([]byte(`{"kanbans":{"good":`+card+`,"bad":`+card+`}}`), &api); err != nil {
		t.Fatal(err)
	}
	ui, err := uiconfig.Of(cfg)
	if err != nil {
		t.Fatal(err)
	}
	got, err := json.Marshal(newDeckWire(ui, api, func() uihost.SchemaSummary {
		return uihost.SchemaSummary{EntityTypes: []string{"project", "task"}, Properties: []uihost.PropertySummary{
			{Name: "mark", Values: []string{"mark_1"}},
			// As when another entity type has a text property named photo.
			{Name: "photo", Type: "string"},
		}}
	}))
	if err != nil {
		t.Fatal(err)
	}
	want := `{"boards":{"bad":{"hide_card_ids":true},"good":{"card_footer":["assigned","comments"],"card_avatar":"photo"}},` +
		`"types":{"project":{"marker":"mark"}}}`
	if string(got) != want {
		t.Errorf("deck = %s, want %s", got, want)
	}
}

// TestConfigRoute_DeckForms pins the JSON of the form settings, and that a
// relation default is served only when it fits the form and the schema.
func TestConfigRoute_DeckForms(t *testing.T) {
	ui := uiconfig.Config{Forms: map[string]uiconfig.Form{
		"flat": {AddAnother: new(bool), TemplateSelect: new(bool), RelationFromParent: map[string]string{
			"manages": "owns", "part_of": "owns", "leads": "gone",
		}},
		"steps":  {RelationFromParent: map[string]string{"manages": "owns"}},
		"hidden": {RelationFromParent: map[string]string{"manages": "owns"}},
	}}
	var api v1.Config
	if err := json.Unmarshal([]byte(`{"forms":{`+
		`"flat":{"relations":[{"relation":"manages","direction":"incoming"},`+
		`{"relation":"leads","direction":"incoming"},{"relation":"part_of"}]},`+
		`"steps":{"steps":[{"relations":[{"relation":"manages","direction":"incoming"}]}]}}}`), &api); err != nil {
		t.Fatal(err)
	}
	got, err := json.Marshal(newDeckWire(ui, api, func() uihost.SchemaSummary {
		return uihost.SchemaSummary{Relations: []uihost.RelationSummary{{Name: "owns"}, {Name: "manages"}}}
	}))
	if err != nil {
		t.Fatal(err)
	}
	want := `{"forms":{"flat":{"template_select":false,"add_another":false,"relation_from_parent":{"manages":"owns"}},` +
		`"hidden":{},"steps":{"relation_from_parent":{"manages":"owns"}}}}`
	if string(got) != want {
		t.Errorf("deck = %s, want %s", got, want)
	}
}

// TestConfigRoute_DeckTaskSections pins the JSON of the task sections, and
// that one is served only when it fits a table section of a view of its type.
func TestConfigRoute_DeckTaskSections(t *testing.T) {
	tasks := uiconfig.TaskSection{Status: "status", Done: []string{"done"}, Date: "due", Person: "assigned", AddLabel: "Add", AddOwnType: true}
	plain := uiconfig.TaskSection{Status: "status", Done: []string{"done"}}
	ui := uiconfig.Config{EntityPages: map[string]uiconfig.EntityPage{"todo": {
		TaskSections: map[string]uiconfig.TaskSection{
			"subs": tasks, "grouped": plain, "cards": plain, "by_type": plain, "other": plain, "gone": plain,
		},
	}}}
	var api v1.Config
	columns := `"columns":[{"property":"title"},{"property":"status"},{"property":"due"},{"relation":"assigned"}]`
	if err := json.Unmarshal([]byte(`{"views":{`+
		`"short":{"entry":{"type":"todo"},"sections":[{"source":"subs","display":"table","columns":[{"property":"title"}]}]},`+
		`"todo":{"entry":{"type":"todo"},"sections":[{"source":"subs","display":"table",`+columns+`},`+
		`{"source":"grouped","display":"table","group_by":"status",`+columns+`},`+
		`{"source":"by_type","display":"table","columns_by_type":{"todo":[{"property":"title"}]},`+columns+`},`+
		`{"source":"cards","display":"cards"}]},`+
		`"crm":{"entry":{"type":"crm.todo"},"sections":[{"source":"other","display":"table",`+columns+`}]}}}`), &api); err != nil {
		t.Fatal(err)
	}
	got, err := json.Marshal(newDeckWire(ui, api, func() uihost.SchemaSummary {
		return uihost.SchemaSummary{EntityTypes: []string{"todo", "crm.todo"}, Properties: []uihost.PropertySummary{
			{Name: "status", Values: []string{"open", "done"}},
			// As when another entity type has a text property named due.
			{Name: "due", Type: "string"},
		}}
	}))
	if err != nil {
		t.Fatal(err)
	}
	want := `{"entity_pages":{"todo":{"task_sections":{"subs":` +
		`{"status":"status","done":["done"],"date":"due","person":"assigned","add_label":"Add","add_own_type":true}}}}}`
	if string(got) != want {
		t.Errorf("deck = %s, want %s", got, want)
	}
}

// TestConfigRoute_DeckParentLine pins the JSON of the parent line, and that one
// is served only when a view of its type has the cards section it names.
func TestConfigRoute_DeckParentLine(t *testing.T) {
	line := func(source string) uiconfig.EntityPage {
		return uiconfig.EntityPage{ParentLine: &uiconfig.ParentLine{Source: source, Relation: "has"}}
	}
	ui := uiconfig.Config{EntityPages: map[string]uiconfig.EntityPage{
		"todo": line("parent"), "table": line("parent"), "gone": line("other"),
	}}
	var api v1.Config
	if err := json.Unmarshal([]byte(`{"views":{`+
		`"todo":{"entry":{"type":"todo"},"sections":[{"source":"parent","display":"cards"}]},`+
		`"table":{"entry":{"type":"table"},"sections":[{"source":"parent","display":"table"}]},`+
		`"gone":{"entry":{"type":"gone"},"sections":[{"source":"parent","display":"cards"}]}}}`), &api); err != nil {
		t.Fatal(err)
	}
	got, err := json.Marshal(newDeckWire(ui, api, func() uihost.SchemaSummary {
		return uihost.SchemaSummary{EntityTypes: []string{"todo", "table", "gone"}}
	}))
	if err != nil {
		t.Fatal(err)
	}
	want := `{"entity_pages":{"gone":{},"table":{},"todo":{"parent_line":{"source":"parent","relation":"has"}}}}`
	if string(got) != want {
		t.Errorf("deck = %s, want %s", got, want)
	}
}

func TestOtherType(t *testing.T) {
	schema := uihost.SchemaSummary{Properties: []uihost.PropertySummary{
		{Name: "due", Type: "datetime"}, {Name: "note", Type: "string"},
	}}
	for name, want := range map[string]string{"": "", "gone": "", "due": "", "note": "string"} {
		if got := otherType(schema, name, []string{"date", "datetime"}); got != want {
			t.Errorf("otherType(%q) = %q, want %q", name, got, want)
		}
	}
}

// TestConfigRoute_NoDeck pins that a project without display settings gets
// no `deck` key, so its response is the one it had before the key existed.
func TestConfigRoute_NoDeck(t *testing.T) {
	w := serveConfig(t, configFrom(t, "ui: {deck: {about: {version: v1}}}\n"), http.MethodGet)
	if strings.Contains(w.Body.String(), `"deck"`) {
		t.Errorf("unset settings served: %s", w.Body.String())
	}
}

func TestAboutWire(t *testing.T) {
	if got := aboutWire(uiconfig.AboutConfig{}); got != nil {
		t.Errorf("empty about = %+v, want nil", got)
	}
	if got := aboutWire(uiconfig.AboutConfig{Links: []uiconfig.AboutLink{{Label: "x", URL: "data:x"}}}); got != nil {
		t.Errorf("only invalid links = %+v, want nil", got)
	}
}

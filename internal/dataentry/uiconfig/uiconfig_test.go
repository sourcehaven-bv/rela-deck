package uiconfig

import (
	"errors"
	"reflect"
	"strings"
	"testing"

	"gopkg.in/yaml.v3"

	"github.com/Sourcehaven-BV/rela/pkg/uihost/uiconf"
)

// load decodes doc after a form block and runs this package's validator on
// its ui.deck block, with messages prefixed as rela prefixes them. rela's
// own checks do not run; that rela calls the registered validator is
// tested in rela (internal/dataentryconfig, internal/cli).
func load(t *testing.T, doc string) (*uiconf.Config, error) {
	t.Helper()
	data := []byte("version: \"1.0\"\nforms:\n  new_todo:\n    entity_type: todo\n    fields:\n" +
		"      - property: title\nkanbans:\n  work: {entity: todo}\ndashboards:\n  mine: {title: Mine}\n" +
		"lists:\n  my_todos: {entity: todo}\n" + doc)
	var cfg uiconf.Config
	if err := yaml.Unmarshal(data, &cfg); err != nil {
		t.Fatalf("unmarshal: %v", err)
	}
	var errs []string
	for _, msg := range validate(cfg.UI(UIName), &cfg) {
		errs = append(errs, uiconf.UIMessagePath(UIName, msg))
	}
	if len(errs) > 0 {
		return &cfg, errors.New(strings.Join(errs, "; "))
	}
	return &cfg, nil
}

func TestValidate_UIDeck(t *testing.T) {
	cases := []struct {
		name, yaml, wantErr string
	}{
		{"absent", "", ""},
		{"both keys", "ui:\n  deck:\n    quick_entry: {form: new_todo}\n    about:\n      version: \"2026.11\"\n" +
			"      links:\n        - {label: Help, url: https://help.example.com/}\n        - {label: Terms, url: /terms}\n", ""},
		{"null block", "ui: {deck: }", ""},
		{"other UI unchecked", "ui: {sail: {quick_entry: {form: nope}}}", ""},
		{"quick entry unknown form", "ui: {deck: {quick_entry: {form: nope}}}",
			`ui.deck.quick_entry: references unknown form "nope"`},
		{"quick entry shortcut", "ui: {deck: {quick_entry: {form: new_todo, shortcut: Cmd+V}}}",
			"ui.deck.quick_entry: shortcut"},
		{"quick entry not a map", "ui: {deck: {quick_entry: [a]}}", "ui.deck.quick_entry:"},
		{"quick entry unknown key", "ui: {deck: {quick_entry: {form: new_todo, hotkey: x}}}",
			`ui.deck.quick_entry: unknown key "hotkey"`},
		{"quick entry targets", "ui: {deck: {quick_entry: {targets: [{prefix: todo, form: new_todo}]}}}", ""},
		{"quick entry no targets", "ui: {deck: {quick_entry: {targets: []}}}",
			"ui.deck.quick_entry: targets is empty"},
		{"quick entry target unknown key", "ui: {deck: {quick_entry: {targets: [{prefix: t, form: new_todo, key: x}]}}}",
			`ui.deck.quick_entry.targets[0]: unknown key "key"`},
		{"block unknown key", "ui: {deck: {quick_entri: {form: new_todo}}}", `ui.deck: unknown key "quick_entri"`},
		{"about link javascript", "ui: {deck: {about: {links: [{label: x, url: 'javascript:alert(1)'}]}}}",
			`ui.deck.about.links[0].url: "javascript:alert(1)"`},
		{"about link without url", "ui: {deck: {about: {links: [{label: Help}]}}}", `ui.deck.about.links[0].url: ""`},
		{"about link without label", "ui: {deck: {about: {links: [{url: /help}]}}}",
			"ui.deck.about.links[0]: label is required"},
		{"about unknown key", "ui: {deck: {about: {vers: '1'}}}", `ui.deck.about: unknown key "vers"`},
		{"about link unknown key", "ui: {deck: {about: {links: [{label: x, url: /x, href: /y}]}}}",
			`ui.deck.about.links[0]: unknown key "href"`},
		{"settings", "ui:\n  deck:\n    boards: {work: {hide_card_ids: true}}\n" +
			"    entity_pages: {crm.todo: {compact_header: true, comments_open: true, body_comments_only: true}}\n" +
			"    dot_colors: {grey: \"#848791\", green: \"#24c067\"}\n    forms: {new_todo: {template_label: Soort}}\n" +
			"    checklists: [{dashboard: mine, list: my_todos, property: status, done: done, date: due}]\n", ""},
		{"checklist on the default dashboard", "ui: {deck: {checklists: [{list: my_todos, property: status, done: done}]}}", ""},
		{"list settings", "ui: {deck: {font_scale: 1.07, boards: {work: {add_label: Add task}}, " +
			"lists: {my_todos: {listed_groups_only: true, add_label: Add task}}}}", ""},
		{"unknown list", "ui: {deck: {lists: {nope: {listed_groups_only: true}}}}",
			`ui.deck.lists: references unknown list "nope"`},
		{"list unknown key", "ui: {deck: {lists: {my_todos: {groups_only: true}}}}",
			`ui.deck.lists.my_todos: unknown key "groups_only"`},
		{"font scale too large", "ui: {deck: {font_scale: 3}}", "ui.deck.font_scale: must be from 0.8 to 1.5"},
		{"font scale zero", "ui: {deck: {font_scale: 0}}", "ui.deck.font_scale: must be from 0.8 to 1.5"},
		{"font scale not a number", "ui: {deck: {font_scale: .nan}}", "ui.deck.font_scale: must be from 0.8 to 1.5"},
		{"font scale text", "ui: {deck: {font_scale: big}}", "ui.deck.font_scale:"},
		{"card layout", "ui: {deck: {boards: {work: {card_footer: [assigned, comments, due], card_avatar: photo}}, " +
			"types: {project: {marker: mark}}}}", ""},
		{"card footer empty", "ui: {deck: {boards: {work: {card_footer: []}}}}",
			"ui.deck.boards.work.card_footer: name at least one card field"},
		{"card footer empty name", "ui: {deck: {boards: {work: {card_footer: [due, '']}}}}",
			"ui.deck.boards.work.card_footer[1]: is empty"},
		{"card footer repeated name", "ui: {deck: {boards: {work: {card_footer: [due, due]}}}}",
			`ui.deck.boards.work.card_footer[1]: "due" is listed twice`},
		{"card footer not a list", "ui: {deck: {boards: {work: {card_footer: {a: b}}}}}", "ui.deck.boards:"},
		{"card avatar without footer", "ui: {deck: {boards: {work: {card_avatar: photo}}}}",
			"ui.deck.boards.work: card_avatar needs card_footer"},
		{"type without marker", "ui: {deck: {types: {project: {}}}}", "ui.deck.types.project: marker is required"},
		{"type unknown key", "ui: {deck: {types: {project: {marker: mark, color: x}}}}",
			`ui.deck.types.project: unknown key "color"`},
		{"entity page layout", "ui: {deck: {hide_changes: true, entity_pages: {crm.todo: " +
			"{single_column: true, subtle_body_heading: true, icon_bar: true}}}}", ""},
		{"entity page layout wrong type", "ui: {deck: {entity_pages: {crm.todo: {icon_bar: maybe}}}}", "ui.deck.entity_pages:"},
		{"hide changes wrong type", "ui: {deck: {hide_changes: maybe}}", "ui.deck.hide_changes:"},
		{"unknown board", "ui: {deck: {boards: {nope: {hide_card_ids: true}}}}",
			`ui.deck.boards: references unknown kanban "nope"`},
		{"board unknown key", "ui: {deck: {boards: {work: {hide_ids: true}}}}",
			`ui.deck.boards.work: unknown key "hide_ids"`},
		{"board wrong type", "ui: {deck: {boards: {work: {hide_card_ids: maybe}}}}", "ui.deck.boards:"},
		{"entity page unknown key", "ui: {deck: {entity_pages: {crm.todo: {compact: true}}}}",
			`ui.deck.entity_pages.crm.todo: unknown key "compact"`},
		{"entity page without a type", "ui: {deck: {entity_pages: {compact_header: true}}}", "ui.deck.entity_pages:"},
		{"number as entity type", "ui: {deck: {entity_pages: {1: {compact: true}}}}", "ui.deck.entity_pages: key 1 must be text"},
		{"number as setting", "ui: {deck: {boards: {work: {1: true}}}}", "ui.deck.boards.work: key 1 must be text"},
		{"number as block", "ui: {deck: {1: {}}}", "ui.deck: key 1 must be text"},
		{"number in a list entry", "ui: {deck: {checklists: [{list: my_todos, property: s, done: d, 1: x}]}}",
			"ui.deck.checklists[0]: key 1 must be text"},
		{"entity page for every type", "ui: {deck: {entity_page: {compact_header: true}}}",
			`ui.deck: unknown key "entity_page"`},
		{"unknown dot name", "ui: {deck: {dot_colors: {amber: '#ff8d00'}}}", `ui.deck.dot_colors: unknown color "amber"`},
		{"named color", "ui: {deck: {dot_colors: {red: crimson}}}", `ui.deck.dot_colors.red: "crimson"`},
		{"short color", "ui: {deck: {dot_colors: {red: '#f00'}}}", `ui.deck.dot_colors.red: "#f00"`},
		{"color with a style behind it", "ui: {deck: {dot_colors: {red: '#ff0000;x:y'}}}", "ui.deck.dot_colors.red:"},
		{"color with a newline", `ui: {deck: {dot_colors: {red: "#ff0000\n"}}}`, "ui.deck.dot_colors.red:"},
		{"unquoted color", "ui:\n  deck:\n    dot_colors:\n      red: #ff0000\n", "ui.deck.dot_colors.red:"},
		{"unknown form", "ui: {deck: {forms: {nope: {template_label: Soort}}}}",
			`ui.deck.forms: references unknown form "nope"`},
		{"form settings", "ui: {deck: {forms: {new_todo: {template_select: false, add_another: false, " +
			"relation_from_parent: {manages: owns}}}}}", ""},
		{"form without add another only", "ui: {deck: {forms: {new_todo: {add_another: false}}}}", ""},
		{"form label with the selector on", "ui: {deck: {forms: {new_todo: {template_label: Soort, template_select: true}}}}", ""},
		{"form that sets nothing", "ui: {deck: {forms: {new_todo: {}}}}", "ui.deck.forms.new_todo: sets nothing"},
		{"form with an empty label", "ui: {deck: {forms: {new_todo: {template_label: ''}}}}",
			"ui.deck.forms.new_todo: sets nothing"},
		{"form with an empty relation map", "ui: {deck: {forms: {new_todo: {relation_from_parent: {}}}}}",
			"ui.deck.forms.new_todo: sets nothing"},
		{"form with a blank label", "ui: {deck: {forms: {new_todo: {template_label: ' '}}}}",
			"ui.deck.forms.new_todo: template_label is blank"},
		{"form label without selector", "ui: {deck: {forms: {new_todo: {template_label: Soort, template_select: false}}}}",
			"ui.deck.forms.new_todo: template_label has no effect with template_select: false"},
		{"form setting of the wrong type", "ui: {deck: {forms: {new_todo: {add_another: maybe}}}}", "ui.deck.forms:"},
		{"form relation without a parent relation", "ui: {deck: {forms: {new_todo: {relation_from_parent: {manages: }}}}}",
			`ui.deck.forms.new_todo.relation_from_parent: "manages" must name`},
		{"form relation as a list", "ui: {deck: {forms: {new_todo: {relation_from_parent: [manages]}}}}", "ui.deck.forms:"},
		{"form unknown key", "ui: {deck: {forms: {new_todo: {template_label: x, label: y}}}}",
			`ui.deck.forms.new_todo: unknown key "label"`},
		{"task section", "ui: {deck: {entity_pages: {crm.todo: {task_sections: {subs: {status: s, done: [d], " +
			"date: due, person: owns, add_label: Add, add_own_type: true}}}}}}", ""},
		{"parent line without source", "ui: {deck: {entity_pages: {crm.todo: {parent_line: {relation: has}}}}}",
			"ui.deck.entity_pages.crm.todo.parent_line: source is required"},
		{"parent line unknown key", "ui: {deck: {entity_pages: {crm.todo: {parent_line: {source: up, label: x}}}}}",
			`ui.deck.entity_pages.crm.todo.parent_line: unknown key "label"`},
		{"task section without status", "ui: {deck: {entity_pages: {crm.todo: {task_sections: {subs: {done: [d]}}}}}}",
			"ui.deck.entity_pages.crm.todo.task_sections.subs: status is required"},
		{"task section without done", "ui: {deck: {entity_pages: {crm.todo: {task_sections: {subs: {status: s}}}}}}",
			"ui.deck.entity_pages.crm.todo.task_sections.subs: done must list"},
		{"task section with a blank done", "ui: {deck: {entity_pages: {crm.todo: {task_sections: {subs: {status: s, done: ['']}}}}}}",
			"ui.deck.entity_pages.crm.todo.task_sections.subs: done must list"},
		{"task section unknown key", "ui: {deck: {entity_pages: {crm.todo: {task_sections: {subs: {status: s, done: [d], due: x}}}}}}",
			`ui.deck.entity_pages.crm.todo.task_sections.subs: unknown key "due"`},
		{"checklist unknown dashboard", "ui: {deck: {checklists: [{dashboard: nope, list: my_todos, property: s, done: d}]}}",
			`ui.deck.checklists[0]: references unknown dashboard "nope"`},
		{"checklist unknown list", "ui: {deck: {checklists: [{list: nope, property: s, done: d}]}}",
			`ui.deck.checklists[0]: references unknown list "nope"`},
		{"checklist without list", "ui: {deck: {checklists: [{property: s, done: d}]}}",
			"ui.deck.checklists[0]: list is required"},
		{"checklist without property", "ui: {deck: {checklists: [{list: my_todos, done: d}]}}",
			"ui.deck.checklists[0]: property is required"},
		{"checklist without done", "ui: {deck: {checklists: [{list: my_todos, property: s}]}}",
			"ui.deck.checklists[0]: done is required"},
		{"checklist twice", "ui: {deck: {checklists: [{list: my_todos, property: s, done: d}, {list: my_todos, property: s, done: e}]}}",
			`ui.deck.checklists[1]: list "my_todos" is already a checklist`},
		{"checklist unknown key", "ui: {deck: {checklists: [{list: my_todos, property: s, done: d, due: x}]}}",
			`ui.deck.checklists[0]: unknown key "due"`},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			_, err := load(t, tc.yaml)
			if tc.wantErr == "" {
				if err != nil {
					t.Fatalf("unexpected error: %v", err)
				}
				return
			}
			if err == nil || !strings.Contains(err.Error(), tc.wantErr) {
				t.Fatalf("error = %v, want it to contain %q", err, tc.wantErr)
			}
		})
	}
}

func TestConfig_CheckEntityTypes(t *testing.T) {
	cfg := Config{EntityPages: map[string]EntityPage{"todo": {}, "nope": {}, "gone": {}}}
	err := cfg.CheckEntityTypes([]string{"todo"})
	want := "ui.deck.entity_pages: references unknown entity type \"gone\"\n" +
		"ui.deck.entity_pages: references unknown entity type \"nope\""
	if err == nil || err.Error() != want {
		t.Errorf("CheckEntityTypes = %v, want %s", err, want)
	}
	if err := cfg.CheckEntityTypes([]string{"gone", "nope", "todo"}); err != nil {
		t.Errorf("known types refused: %v", err)
	}
}

func TestForm_CheckRelations(t *testing.T) {
	f := Form{RelationFromParent: map[string]string{"manages": "owns", "reviews": "owns", "leads": "gone"}}
	got, err := f.CheckRelations([]string{"manages", "leads"}, []string{"owns"})
	if want := map[string]string{"manages": "owns"}; !reflect.DeepEqual(got, want) {
		t.Errorf("CheckRelations = %v, want %v", got, want)
	}
	want := "relation_from_parent.leads: references unknown relation \"gone\"\n" +
		"relation_from_parent: the form has no incoming relation field \"reviews\""
	if err == nil || err.Error() != want {
		t.Errorf("err = %v, want %s", err, want)
	}
	if _, err := f.CheckRelations([]string{"leads", "manages", "reviews"}, []string{"gone", "owns"}); err != nil {
		t.Errorf("fitting entries refused: %v", err)
	}
}

func TestTaskSection_Check(t *testing.T) {
	section := TaskSection{Status: "status", Done: []string{"done"}, Date: "due", Person: "assigned"}
	title, status := uiconf.ListColumn{Property: "title"}, uiconf.ListColumn{Property: "status"}
	due, person := uiconf.ListColumn{Property: "due"}, uiconf.ListColumn{Relation: "assigned", Direction: "incoming"}
	values := map[string][]string{"status": {"open", "done"}}
	for _, tc := range []struct {
		name    string
		section TaskSection
		columns []uiconf.ListColumn
		want    string
	}{
		{"fits", section, []uiconf.ListColumn{title, status, due, person}, ""},
		{"status and done only", TaskSection{Status: "status", Done: []string{"done"}}, []uiconf.ListColumn{status, title}, ""},
		{"no status column", section, []uiconf.ListColumn{title, due, person}, `"status" is not a column`},
		{"no date column", section, []uiconf.ListColumn{title, status, person}, `"due" is not a column`},
		{"no person column", section, []uiconf.ListColumn{title, status, due}, `relation "assigned" is not a column`},
		{"no title column", section, []uiconf.ListColumn{status, due, person}, "no other column"},
		{"editable column", section, []uiconf.ListColumn{title, {Property: "status", Render: "input"}, due, person}, "is editable"},
		{"unknown done value", TaskSection{Status: "status", Done: []string{"done", "nope"}},
			[]uiconf.ListColumn{title, status}, `"nope" is not a value of property "status"`},
	} {
		t.Run(tc.name, func(t *testing.T) {
			err := tc.section.Check(tc.columns, values)
			if tc.want == "" && err != nil || tc.want != "" && (err == nil || !strings.Contains(err.Error(), tc.want)) {
				t.Errorf("Check = %v, want %q", err, tc.want)
			}
		})
	}
}

func TestList_CheckGroups(t *testing.T) {
	values := map[string][]string{"status": {"open", "done"}, "title": nil}
	for _, tc := range []struct {
		name    string
		groupBy *uiconf.ListGroupBy
		want    string
	}{
		{"fits", &uiconf.ListGroupBy{Property: "status", Groups: []uiconf.ListGroup{{Value: "done"}}}, ""},
		{"no grouping", nil, "no group_by"},
		{"no groups", &uiconf.ListGroupBy{Property: "status"}, "no groups"},
		{"no choice list", &uiconf.ListGroupBy{Property: "title", Groups: []uiconf.ListGroup{{Value: "x"}}},
			`"title" is not a property with a choice list`},
		{"unknown value", &uiconf.ListGroupBy{Property: "status", Groups: []uiconf.ListGroup{{Value: "nope"}}},
			`"nope" is not a value of property "status"`},
	} {
		t.Run(tc.name, func(t *testing.T) {
			wantErr(t, List{ListedGroupsOnly: true}.CheckGroups(tc.groupBy, values), tc.want)
		})
	}
}

func TestOf(t *testing.T) {
	cfg, err := load(t, "ui:\n  deck:\n    quick_entry: {form: new_todo, shortcut: Alt+F2}\n"+
		"    about: {version: v1, links: [{label: Help, url: /help}]}\n")
	if err != nil {
		t.Fatal(err)
	}
	got, err := Of(cfg)
	if err != nil {
		t.Fatal(err)
	}
	want := Config{
		QuickEntry: &QuickEntry{Form: "new_todo", Shortcut: "Alt+F2"},
		About:      AboutConfig{Version: "v1", Links: []AboutLink{{Label: "Help", URL: "/help"}}},
	}
	if !reflect.DeepEqual(got, want) {
		t.Fatalf("Of = %+v, want %+v", got, want)
	}
	if got, err := Of(nil); err != nil || got.QuickEntry != nil {
		t.Fatalf("Of(nil) = %+v, %v", got, err)
	}
	if got, err := Of(uiconf.New(nil)); err != nil || got.QuickEntry != nil || len(got.About.Links) != 0 {
		t.Fatalf("Of(empty) = %+v, %v", got, err)
	}
}

func TestOf_DecodeError(t *testing.T) {
	for _, tc := range []struct{ doc, want string }{
		{"ui: {deck: {quick_entry: [a]}}\n", "ui.deck.quick_entry: "},
		{"ui: {deck: {about: [b]}}\n", "ui.deck.about: "},
		{"ui: {deck: [c]}\n", "ui.deck: yaml:"},
	} {
		var cfg uiconf.Config
		if err := yaml.Unmarshal([]byte(tc.doc), &cfg); err != nil {
			t.Fatal(err)
		}
		if _, err := Of(&cfg); err == nil || !strings.Contains(err.Error(), tc.want) {
			t.Errorf("%s: err = %v, want %q", tc.doc, err, tc.want)
		}
	}
}

// TestQuickEntryOf pins that the desktop hotkey reads quick_entry alone,
// so a bad about block cannot take it away.
func TestQuickEntryOf(t *testing.T) {
	sec := func(doc string) uiconf.UISection {
		var cfg uiconf.Config
		if err := yaml.Unmarshal([]byte(doc), &cfg); err != nil {
			t.Fatal(err)
		}
		return cfg.UI(UIName)
	}
	q, err := QuickEntryOf(sec("ui: {deck: {quick_entry: {form: f, shortcut: Alt+F2}, about: [bad]}}\n"))
	if err != nil || q == nil || q.Shortcut != "Alt+F2" {
		t.Fatalf("QuickEntryOf = %+v, %v", q, err)
	}
	if q, err := QuickEntryOf(sec("ui: {deck: {about: {}}}\n")); err != nil || q != nil {
		t.Fatalf("no quick entry: %+v, %v", q, err)
	}
	if _, err := QuickEntryOf(sec("ui: {deck: {quick_entry: [a]}}\n")); err == nil ||
		!strings.Contains(err.Error(), "ui.deck.quick_entry: ") {

		t.Fatalf("bad quick entry: %v", err)
	}
	if _, err := QuickEntryOf(sec("ui: {deck: [a]}\n")); err == nil || !strings.Contains(err.Error(), "ui.deck: ") {
		t.Fatalf("bad block: %v", err)
	}
}

func TestServedLinks(t *testing.T) {
	a := AboutConfig{Links: []AboutLink{
		{Label: "Help", URL: "https://help.example.com/"},
		{Label: "x", URL: "data:x"},
		{Label: " ", URL: "/blank"},
	}}
	got := a.ServedLinks()
	if len(got) != 1 || got[0].Label != "Help" {
		t.Fatalf("ServedLinks = %+v", got)
	}
}

func TestChecklistCheck(t *testing.T) {
	cards := []uiconf.DashboardCard{
		{List: "my_todos", Display: "count"},
		{List: "my_todos", Display: "table", Columns: []uiconf.ListColumn{{Property: "title"}, {Property: "due"}}},
		{List: "counted", Display: "count"},
	}
	values := map[string][]string{"status": {"open", "done"}, "title": nil}
	good := Checklist{List: "my_todos", Property: "status", Done: "done", Date: "due"}
	cases := []struct {
		name    string
		edit    func(*Checklist)
		wantErr string
	}{
		{"fits", func(*Checklist) {}, ""},
		{"no date", func(c *Checklist) { c.Date = "" }, ""},
		{"no table card", func(c *Checklist) { c.List = "counted" }, `no table card with list "counted"`},
		{"date not a column", func(c *Checklist) { c.Date = "start" }, `date "start" is not a column`},
		{"unknown property", func(c *Checklist) { c.Property = "state" }, `unknown property "state"`},
		{"unknown value", func(c *Checklist) { c.Done = "gereed" }, `"gereed" is not a value of property "status"`},
		{"property without values", func(c *Checklist) { c.Property = "title" }, `"done" is not a value`},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			c := good
			tc.edit(&c)
			err := c.Check(cards, values)
			if tc.wantErr == "" {
				if err != nil {
					t.Fatalf("unexpected error: %v", err)
				}
				return
			}
			if err == nil || !strings.Contains(err.Error(), tc.wantErr) {
				t.Fatalf("error = %v, want it to contain %q", err, tc.wantErr)
			}
		})
	}
}

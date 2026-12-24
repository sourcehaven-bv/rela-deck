package uiconfig

import (
	"strings"
	"testing"

	"gopkg.in/yaml.v3"

	"github.com/Sourcehaven-BV/rela/pkg/uihost/uiconf"
)

// decodeConfig reads doc as an app.yaml, without rela's validation.
func decodeConfig(t *testing.T, doc string) *uiconf.Config {
	t.Helper()
	var cfg uiconf.Config
	if err := yaml.Unmarshal([]byte(doc), &cfg); err != nil {
		t.Fatalf("unmarshal: %v", err)
	}
	return &cfg
}

func TestValidateQuickEntry(t *testing.T) {
	cfg := decodeConfig(t, "forms: {new_todo: {entity_type: todo}, new_note: {entity_type: note}}\n"+
		"lists: {inbox: {entity_type: todo, assign: {}}, all: {entity_type: todo}}\n")
	cases := []struct {
		name string
		q    *QuickEntry
		want string // substring of the one error; "" for none
	}{
		{"absent", nil, ""},
		{"form only", &QuickEntry{Form: "new_todo"}, ""},
		{"form and list", &QuickEntry{Form: "new_todo", List: "inbox"}, ""},
		{"custom shortcut", &QuickEntry{Form: "new_todo", Shortcut: "Cmd+Option+N"}, ""},
		{"OptionOrAlt", &QuickEntry{Form: "new_todo", Shortcut: "OptionOrAlt+Space"}, ""},
		{"Command", &QuickEntry{Form: "new_todo", Shortcut: "Command+Shift+N"}, ""},
		{"function key", &QuickEntry{Form: "new_todo", Shortcut: "Ctrl+F12"}, ""},
		{"no form", &QuickEntry{}, "form is required"},
		{"unknown form", &QuickEntry{Form: "nope"}, `unknown form "nope"`},
		{"unknown list", &QuickEntry{Form: "new_todo", List: "nope"}, `unknown list "nope"`},
		{"list without assign", &QuickEntry{Form: "new_todo", List: "all"}, "no assign: block"},
		{"type mismatch", &QuickEntry{Form: "new_note", List: "inbox"}, `is over "todo"`},
		{"no modifier", &QuickEntry{Form: "new_todo", Shortcut: "Q"}, "at least one modifier"},
		{"unknown key", &QuickEntry{Form: "new_todo", Shortcut: "Cmd+Banana"}, `unknown key "banana"`},
		{"unknown modifier", &QuickEntry{Form: "new_todo", Shortcut: "Hyper+K"}, `unknown modifier "hyper"`},
		{"F13", &QuickEntry{Form: "new_todo", Shortcut: "Cmd+F13"}, "unknown key"},
		{"Cmd+V", &QuickEntry{Form: "new_todo", Shortcut: "Cmd+V"}, "needs Shift or Alt"},
		{"Ctrl+Space", &QuickEntry{Form: "new_todo", Shortcut: "Ctrl+Space"}, "needs Shift or Alt"},
		{"F01", &QuickEntry{Form: "new_todo", Shortcut: "Cmd+F01"}, "unknown key"},
		{"empty key", &QuickEntry{Form: "new_todo", Shortcut: "Cmd+"}, "unknown key"},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			errs := validateQuickEntry(tc.q, cfg)
			if tc.want == "" {
				if len(errs) != 0 {
					t.Fatalf("want no errors, got %v", errs)
				}
				return
			}
			if len(errs) != 1 || !strings.Contains(errs[0], tc.want) {
				t.Fatalf("want one error containing %q, got %v", tc.want, errs)
			}
		})
	}
}

func TestValidateQuickEntry_Targets(t *testing.T) {
	cfg := decodeConfig(t, "forms: {new_todo: {entity_type: todo}, new_note: {entity_type: note}}\n"+
		"lists: {inbox: {entity_type: todo, assign: {}}, all: {entity_type: todo}}\n")
	todo := QuickEntryTarget{Prefix: "todo", Form: "new_todo", List: "inbox"}
	cases := []struct {
		name string
		q    *QuickEntry
		want string // substring of the one error; "" for none
	}{
		{"one", &QuickEntry{Targets: []QuickEntryTarget{todo}}, ""},
		{"several", &QuickEntry{Targets: []QuickEntryTarget{todo, {Prefix: "my-note_2", Form: "new_note"}}}, ""},
		{"with shortcut", &QuickEntry{Shortcut: "Alt+F2", Targets: []QuickEntryTarget{todo}}, ""},
		{"same form twice", &QuickEntry{Targets: []QuickEntryTarget{todo, {Prefix: "later", Form: "new_todo"}}}, ""},
		{"empty", &QuickEntry{Targets: []QuickEntryTarget{}}, "targets is empty"},
		{"with form", &QuickEntry{Form: "new_todo", Targets: []QuickEntryTarget{todo}}, "not both"},
		{"with list", &QuickEntry{List: "inbox", Targets: []QuickEntryTarget{todo}}, "not both"},
		{"bad shortcut", &QuickEntry{Shortcut: "Q", Targets: []QuickEntryTarget{todo}}, "at least one modifier"},
		{"no prefix", &QuickEntry{Targets: []QuickEntryTarget{{Form: "new_todo"}}}, "targets[0]: prefix is required"},
		{"two words", &QuickEntry{Targets: []QuickEntryTarget{{Prefix: "a b", Form: "new_todo"}}}, "must be one word"},
		{"colon", &QuickEntry{Targets: []QuickEntryTarget{{Prefix: "a:", Form: "new_todo"}}}, "must be one word"},
		{"newline", &QuickEntry{Targets: []QuickEntryTarget{{Prefix: "a\n", Form: "new_todo"}}}, "must be one word"},
		{"duplicate", &QuickEntry{Targets: []QuickEntryTarget{todo, {Prefix: "TODO", Form: "new_note"}}},
			`targets[1]: prefix "TODO" is used twice`},
		{"no form", &QuickEntry{Targets: []QuickEntryTarget{{Prefix: "x"}}}, "targets[0]: form is required"},
		{"unknown form", &QuickEntry{Targets: []QuickEntryTarget{todo, {Prefix: "x", Form: "nope"}}},
			`targets[1]: references unknown form "nope"`},
		{"unknown list", &QuickEntry{Targets: []QuickEntryTarget{{Prefix: "x", Form: "new_todo", List: "nope"}}},
			`unknown list "nope"`},
		{"list without assign", &QuickEntry{Targets: []QuickEntryTarget{{Prefix: "x", Form: "new_todo", List: "all"}}},
			"no assign: block"},
		{"type mismatch", &QuickEntry{Targets: []QuickEntryTarget{{Prefix: "x", Form: "new_note", List: "inbox"}}},
			`is over "todo"`},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			errs := validateQuickEntry(tc.q, cfg)
			if tc.want == "" {
				if len(errs) != 0 {
					t.Fatalf("want no errors, got %v", errs)
				}
				return
			}
			if len(errs) != 1 || !strings.Contains(errs[0], tc.want) {
				t.Fatalf("want one error containing %q, got %v", tc.want, errs)
			}
		})
	}
}

func TestValidateQuickEntry_ActionKeyQ(t *testing.T) {
	cfg := decodeConfig(t, "forms: {new_todo: {entity_type: todo}}\n"+
		"actions: {quit: {key: q}, shifted: {key: Q}, other: {key: x}}\n")
	if errs := validateQuickEntry(nil, cfg); len(errs) != 0 {
		t.Fatalf("without quick_entry, key q is free: %v", errs)
	}
	errs := validateQuickEntry(&QuickEntry{Form: "new_todo"}, cfg)
	if len(errs) != 1 || !strings.Contains(errs[0], `quick_entry: key "q", which opens quick entry, is declared by action "quit"`) {
		t.Fatalf("got %v", errs)
	}
}

func TestQuickEntryAccelerator(t *testing.T) {
	if got := (&QuickEntry{}).Accelerator(); got != DefaultQuickEntryShortcut {
		t.Errorf("default: got %q", got)
	}
	if got := (&QuickEntry{Shortcut: "Cmd+K"}).Accelerator(); got != "Cmd+K" {
		t.Errorf("custom: got %q", got)
	}
	if msg := checkAccelerator(DefaultQuickEntryShortcut); msg != "" {
		t.Errorf("the default must validate: %s", msg)
	}
}

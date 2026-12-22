package serverui

import (
	"testing"

	"gopkg.in/yaml.v3"

	"github.com/Sourcehaven-BV/rela/pkg/uihost"
	"github.com/Sourcehaven-BV/rela/pkg/uihost/uiconf"
)

func hostWith(t *testing.T, doc string) uihost.Host {
	t.Helper()
	var cfg uiconf.Config
	if err := yaml.Unmarshal([]byte(doc), &cfg); err != nil {
		t.Fatal(err)
	}
	return uihost.Host{State: func() uihost.Snapshot {
		return uihost.Snapshot{Config: &cfg, Schema: func() uihost.SchemaSummary {
			return uihost.SchemaSummary{EntityTypes: []string{"crm.todo"}}
		}}
	}}
}

const (
	knownType   = "ui: {deck: {entity_pages: {crm.todo: {compact_header: true}}}}\n"
	unknownType = "ui: {deck: {entity_pages: {todo: {compact_header: true}}}}\n"
)

func TestStartGuard(t *testing.T) {
	cases := []struct {
		name   string
		builds []string
		tenant bool
		want   int
	}{
		{"no settings", []string{""}, false, 0},
		{"known type", []string{knownType}, false, 0},
		{"unknown type", []string{unknownType}, false, 1},
		{"undecodable settings", []string{"ui: {deck: {entity_pages: [a]}}\n"}, false, 1},
		{"unknown type after the start", []string{knownType, unknownType}, false, 0},
		{"unknown type in one tenant", []string{unknownType}, true, 0},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			var g startGuard
			built := 0
			build := g.builder(func(uihost.Host) uihost.UI { built++; return nil })
			code := Run(func() int {
				if tc.tenant && g.tenantShell(nil) == nil {
					t.Error("no tenant shell")
				}
				for _, doc := range tc.builds {
					build(hostWith(t, doc))
				}
				return 0
			})
			if code != tc.want {
				t.Errorf("exit code = %d, want %d", code, tc.want)
			}
			if wantBuilt := len(tc.builds) * (1 - tc.want); built != wantBuilt {
				t.Errorf("built %d UIs, want %d", built, wantBuilt)
			}
		})
	}
}

func TestRun_KeepsOtherPanics(t *testing.T) {
	defer func() {
		if r := recover(); r != "other" {
			t.Errorf("recovered %v, want the original panic", r)
		}
	}()
	Run(func() int { panic("other") })
}

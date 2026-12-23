package dataentry

import (
	"log/slog"
	"slices"

	"github.com/Sourcehaven-BV/rela-deck/internal/dataentry/uiconfig"
	v1 "github.com/Sourcehaven-BV/rela/pkg/apiwire/v1"
	"github.com/Sourcehaven-BV/rela/pkg/uihost"
	"github.com/Sourcehaven-BV/rela/pkg/uihost/uiconf"
)

// configWire is `/api/v1/_config`: the API part plus the `ui.deck:` display
// settings under `deck`, which only this UI's SPA reads
// (frontend/src/types/deck.ts).
type configWire struct {
	v1.Config
	Deck *deckWire `json:"deck,omitempty"`
}

type deckWire struct {
	Boards      map[string]boardWire      `json:"boards,omitempty"`
	EntityPages map[string]entityPageWire `json:"entity_pages,omitempty"`
	DotColors   map[string]string         `json:"dot_colors,omitempty"`
	Forms       map[string]formWire       `json:"forms,omitempty"`
	Checklists  []checklistWire           `json:"checklists,omitempty"`
	Lists       map[string]listWire       `json:"lists,omitempty"`
	FontScale   *float64                  `json:"font_scale,omitempty"`
}

type boardWire struct {
	HideCardIDs bool   `json:"hide_card_ids,omitempty"`
	AddLabel    string `json:"add_label,omitempty"`
}

type listWire struct {
	ListedGroupsOnly bool   `json:"listed_groups_only,omitempty"`
	AddLabel         string `json:"add_label,omitempty"`
}

type entityPageWire struct {
	CompactHeader bool `json:"compact_header,omitempty"`
	CommentsOpen  bool `json:"comments_open,omitempty"`
}

type formWire struct {
	TemplateLabel      string            `json:"template_label,omitempty"`
	TemplateSelect     *bool             `json:"template_select,omitempty"`
	AddAnother         *bool             `json:"add_another,omitempty"`
	RelationFromParent map[string]string `json:"relation_from_parent,omitempty"`
}

type checklistWire struct {
	Dashboard string `json:"dashboard,omitempty"`
	List      string `json:"list"`
	Property  string `json:"property"`
	Done      string `json:"done"`
	Date      string `json:"date,omitempty"`
}

// newDeckWire projects the display settings of ui. A checklist that does not
// fit its dashboard in api or the schema is logged and left out, so its card
// stays an ordinary table, and so are an entity page of an unknown type and a
// relation default that does not fit its form: the load-time validator cannot
// see these.
//
// Nil: schema may be nil when no setting needs it; the result is nil when ui
// has no display settings.
func newDeckWire(ui uiconfig.Config, api v1.Config, schema func() uihost.SchemaSummary) *deckWire {
	var out deckWire
	set := false
	for id, b := range ui.Boards {
		if out.Boards == nil {
			out.Boards = map[string]boardWire{}
		}
		out.Boards[id], set = boardWire(b), true
	}
	for id, l := range ui.Lists {
		if out.Lists == nil {
			out.Lists = map[string]listWire{}
		}
		out.Lists[id], set = listWire(l), true
	}
	if ui.FontScale != nil {
		out.FontScale, set = ui.FontScale, true
	}
	if len(ui.EntityPages) > 0 {
		out.EntityPages = entityPagesWire(ui, schema().EntityTypes)
		set = set || len(out.EntityPages) > 0
	}
	if len(ui.DotColors) > 0 {
		out.DotColors, set = ui.DotColors, true
	}
	for id, f := range ui.Forms {
		if out.Forms == nil {
			out.Forms = map[string]formWire{}
		}
		if len(f.RelationFromParent) > 0 {
			f.RelationFromParent = relationsFromParent(id, f, api, schema())
		}
		out.Forms[id], set = formWire(f), true
	}
	if len(ui.Checklists) > 0 {
		out.Checklists = checklistsWire(ui.Checklists, api, schema())
		set = set || len(out.Checklists) > 0
	}
	if !set {
		return nil
	}
	return &out
}

// relationsFromParent are the relation defaults of form id that fit it. api
// may lack the form for this user, who then gets no default and no log line.
func relationsFromParent(id string, f uiconfig.Form, api v1.Config, schema uihost.SchemaSummary) map[string]string {
	form, ok := api.Forms[id]
	if !ok {
		return nil
	}
	var incoming []string
	for _, r := range form.Relations {
		if r.Direction == "incoming" {
			incoming = append(incoming, r.Relation)
		}
	}
	for _, step := range form.Steps {
		for _, r := range step.Relations {
			if r.Direction == "incoming" {
				incoming = append(incoming, r.Relation)
			}
		}
	}
	names := make([]string, 0, len(schema.Relations))
	for _, r := range schema.Relations {
		names = append(names, r.Name)
	}
	fits, err := f.CheckRelations(incoming, names)
	if err != nil {
		slog.Error("dataentry: ui.deck.forms entry not used", "form", id, "err", err)
	}
	return fits
}

func entityPagesWire(ui uiconfig.Config, types []string) map[string]entityPageWire {
	if err := ui.CheckEntityTypes(types); err != nil {
		slog.Error("dataentry: ui.deck.entity_pages entries not used", "err", err)
	}
	out := map[string]entityPageWire{}
	for id, p := range ui.EntityPages {
		if slices.Contains(types, id) {
			out[id] = entityPageWire(p)
		}
	}
	return out
}

func checklistsWire(lists []uiconfig.Checklist, api v1.Config, schema uihost.SchemaSummary) []checklistWire {
	values := map[string][]string{}
	for _, p := range schema.Properties {
		values[p.Name] = append(values[p.Name], p.Values...)
	}
	var out []checklistWire
	for i, c := range lists {
		if err := c.Check(dashboardCards(api, c.Dashboard), values); err != nil {
			slog.Error("dataentry: ui.deck.checklists entry not used", "index", i, "dashboard", c.Dashboard, "err", err)
			continue
		}
		out = append(out, checklistWire(c))
	}
	return out
}

// dashboardCards are the configured cards of dashboard name, or of the
// default dashboard for "". Nil: for an unknown name.
func dashboardCards(api v1.Config, name string) []uiconf.DashboardCard {
	if name != "" {
		return api.Dashboards[name].Cards
	}
	if api.Dashboard == nil {
		return nil
	}
	return api.Dashboard.Cards
}

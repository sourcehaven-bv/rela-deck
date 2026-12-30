package dataentry

import (
	"fmt"
	"log/slog"
	"maps"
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
	Types       map[string]typeWire       `json:"types,omitempty"`
	HideChanges bool                      `json:"hide_changes,omitempty"`
}

type boardWire struct {
	HideCardIDs bool     `json:"hide_card_ids,omitempty"`
	AddLabel    string   `json:"add_label,omitempty"`
	CardFooter  []string `json:"card_footer,omitempty"`
	CardAvatar  string   `json:"card_avatar,omitempty"`
}

type typeWire struct {
	Marker string `json:"marker"`
}

type listWire struct {
	ListedGroupsOnly bool   `json:"listed_groups_only,omitempty"`
	AddLabel         string `json:"add_label,omitempty"`
	HideCheckboxes   bool   `json:"hide_checkboxes,omitempty"`
	PlainLinks       bool   `json:"plain_links,omitempty"`
}

type entityPageWire struct {
	Release           *uiconfig.Release `json:"release,omitempty"`
	CompactHeader     bool              `json:"compact_header,omitempty"`
	CommentsOpen      bool              `json:"comments_open,omitempty"`
	BodyCommentsOnly  bool              `json:"body_comments_only,omitempty"`
	SingleColumn      bool              `json:"single_column,omitempty"`
	SubtleBodyHeading bool              `json:"subtle_body_heading,omitempty"`
	IconBar           bool              `json:"icon_bar,omitempty"`
	// TaskSections is keyed by the source of a section of the page.
	TaskSections map[string]taskSectionWire `json:"task_sections,omitempty"`
	ParentLine   *parentLineWire            `json:"parent_line,omitempty"`
}

type parentLineWire struct {
	Source   string `json:"source"`
	Relation string `json:"relation,omitempty"`
}

type taskSectionWire struct {
	Status     string   `json:"status"`
	Done       []string `json:"done"`
	Date       string   `json:"date,omitempty"`
	Person     string   `json:"person,omitempty"`
	AddLabel   string   `json:"add_label,omitempty"`
	AddOwnType bool     `json:"add_own_type,omitempty"`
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
// stays an ordinary table. So are an entity page and a marker that do not fit
// the schema, listed groups that do not fit their list, card settings that do
// not fit their board, and a relation default that does not fit its form: the load-time validator cannot see those.
//
// Nil: a nil schema is not called without a setting that needs it; the result
// is nil when ui has no display settings.
func newDeckWire(ui uiconfig.Config, api v1.Config, schema func() uihost.SchemaSummary) *deckWire {
	var out deckWire
	set := false
	if len(ui.Boards) > 0 {
		out.Boards, set = boardsWire(ui.Boards, api, schema), true
	}
	if len(ui.Types) > 0 {
		out.Types = typesWire(ui.Types, schema())
		set = set || len(out.Types) > 0
	}
	for id, l := range ui.Lists {
		if out.Lists == nil {
			out.Lists = map[string]listWire{}
		}
		if l.ListedGroupsOnly {
			if err := l.CheckGroups(api.Lists[id].GroupBy, propertyValues(schema())); err != nil {
				slog.Error("dataentry: ui.deck.lists listed_groups_only not used", "list", id, "err", err)
				l.ListedGroupsOnly = false
			}
		}
		out.Lists[id], set = listWire(l), true
	}
	if ui.FontScale != nil {
		out.FontScale, set = ui.FontScale, true
	}
	if ui.HideChanges {
		out.HideChanges, set = true, true
	}
	if len(ui.EntityPages) > 0 {
		out.EntityPages = entityPagesWire(ui, api, schema())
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

// boardsWire projects the board settings. Card settings that do not fit the
// board's card are logged and left out, so its cards stay ordinary ones,
// which show every field.
func boardsWire(
	boards map[string]uiconfig.Board, api v1.Config, schema func() uihost.SchemaSummary,
) map[string]boardWire {
	out := map[string]boardWire{}
	for id, b := range boards {
		var s uihost.SchemaSummary
		if b.CardAvatar != "" {
			s = schema()
		}
		if err := b.CheckCard(api.Kanbans[id].Card.Fields, slices.Collect(maps.Keys(propertyValues(s)))); err != nil {
			slog.Error("dataentry: ui.deck.boards card layout not used", "board", id, "err", err)
			b.CardFooter, b.CardAvatar = nil, ""
		}
		warnOtherType(s, "ui.deck.boards."+id+".card_avatar", b.CardAvatar, "file")
		out[id] = boardWire(b)
	}
	return out
}

func typesWire(types map[string]uiconfig.EntityType, schema uihost.SchemaSummary) map[string]typeWire {
	values := propertyValues(schema)
	out := map[string]typeWire{}
	for id, t := range types {
		if err := t.Check(id, schema.EntityTypes, values); err != nil {
			slog.Error("dataentry: ui.deck.types entry not used", "type", id, "err", err)
			continue
		}
		out[id] = typeWire(t)
	}
	return out
}

// propertyValues maps each property name of schema to its allowed values.
func propertyValues(schema uihost.SchemaSummary) map[string][]string {
	values := map[string][]string{}
	for _, p := range schema.Properties {
		values[p.Name] = append(values[p.Name], p.Values...)
	}
	return values
}

// warnOtherType logs that property name, used by setting, has none of types.
// It is no reason to refuse the setting: schema gives one type per name, also
// when entity types declare the name with different types.
func warnOtherType(schema uihost.SchemaSummary, setting, name string, types ...string) {
	if got := otherType(schema, name, types); got != "" {
		slog.Warn("dataentry: property may have the wrong type", "setting", setting, "property", name,
			"type", got, "want", types)
	}
}

// otherType is the type of property name when it is none of types, else "".
func otherType(schema uihost.SchemaSummary, name string, types []string) string {
	for _, p := range schema.Properties {
		if p.Name == name && !slices.Contains(types, p.Type) {
			return p.Type
		}
	}
	return ""
}

// relationsFromParent are the relation defaults of form id that fit it. The
// others are logged and left out.
func relationsFromParent(id string, f uiconfig.Form, api v1.Config, schema uihost.SchemaSummary) map[string]string {
	form, ok := api.Forms[id]
	if !ok {
		slog.Error("dataentry: ui.deck.forms entry not used", "form", id, "err", "the form is not served")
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

func entityPagesWire(ui uiconfig.Config, api v1.Config, schema uihost.SchemaSummary) map[string]entityPageWire {
	types := schema.EntityTypes
	if err := ui.CheckEntityTypes(types); err != nil {
		slog.Error("dataentry: ui.deck.entity_pages entries not used", "err", err)
	}
	out := map[string]entityPageWire{}
	for id, p := range ui.EntityPages {
		if slices.Contains(types, id) {
			out[id] = entityPageWire{
				Release: p.Release, CompactHeader: p.CompactHeader, CommentsOpen: p.CommentsOpen,
				BodyCommentsOnly: p.BodyCommentsOnly, SingleColumn: p.SingleColumn,
				SubtleBodyHeading: p.SubtleBodyHeading, IconBar: p.IconBar,
				TaskSections: taskSectionsWire(id, p.TaskSections, api, schema),
				ParentLine:   parentLineToWire(id, p.ParentLine, api),
			}
		}
	}
	return out
}

// parentLineToWire is the parent line of entity type id. Nil: when p is nil, or
// when no view of the type has its cards section, which is logged.
func parentLineToWire(id string, p *uiconfig.ParentLine, api v1.Config) *parentLineWire {
	if p == nil {
		return nil
	}
	cards, rights := false, p.Relation == ""
	for _, view := range api.Views {
		if view.Entry.Type != id {
			continue
		}
		for _, sec := range view.Sections {
			cards = cards || sec.Source == p.Source && sec.Display == "cards"
			for _, f := range sec.Fields {
				rights = rights || sec.Source == "entry" && f.Relation == p.Relation && f.Direction == "incoming"
			}
		}
	}
	if cards {
		if !rights {
			slog.Error("dataentry: ui.deck.entity_pages parent_line offers no unlink: no entry section has an incoming field of the relation",
				"type", id, "relation", p.Relation)
		}
		w := parentLineWire(*p)
		return &w
	}
	slog.Error("dataentry: ui.deck.entity_pages parent_line not used: no view of the type has a cards section with this source",
		"type", id, "source", p.Source)
	return nil
}

// taskSectionsWire are the task sections of entity type id that fit a section
// of one of its views. The others are logged and left out, so their section
// stays a table. Nil: when none fits.
func taskSectionsWire(
	id string, sections map[string]uiconfig.TaskSection, api v1.Config, schema uihost.SchemaSummary,
) map[string]taskSectionWire {
	values := propertyValues(schema)
	var out map[string]taskSectionWire
	for source, s := range sections {
		err := fmt.Errorf("no view of the type has an ungrouped table section with source %q", source)
		for _, view := range api.Views {
			for _, sec := range view.Sections {
				flat := sec.Display == "table" && sec.GroupBy == "" && len(sec.ColumnsByType) == 0
				if view.Entry.Type != id || sec.Source != source || !flat || err == nil {
					continue
				}
				err = s.Check(sec.Columns, values)
			}
		}
		if err != nil {
			slog.Error("dataentry: ui.deck.entity_pages task section not used", "type", id, "source", source, "err", err)
			continue
		}
		if out == nil {
			out = map[string]taskSectionWire{}
		}
		out[source] = taskSectionWire(s)
		warnOtherType(schema, "ui.deck.entity_pages."+id+".task_sections."+source+".date", s.Date, "date", "datetime")
	}
	return out
}

func checklistsWire(lists []uiconfig.Checklist, api v1.Config, schema uihost.SchemaSummary) []checklistWire {
	values := propertyValues(schema)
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

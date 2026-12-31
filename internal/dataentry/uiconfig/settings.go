package uiconfig

import (
	"errors"
	"fmt"
	"maps"
	"regexp"
	"slices"
	"strings"

	"github.com/Sourcehaven-BV/rela/pkg/uihost/uiconf"
)

// Board is `ui.deck.boards.<kanban>:`.
type Board struct {
	// HideCardIDs leaves the entity id off each card. The card's title stays
	// its link, so the id is still in the address.
	HideCardIDs bool `yaml:"hide_card_ids"`
	// AddLabel is the text of the quick-add control; empty keeps the default.
	AddLabel string `yaml:"add_label"`
	// CardFooter lays the card out as labeled rows with a footer, and names
	// the card fields in the footer: a property, a relation or "comments".
	// Every other card field is a row. Empty keeps the ordinary card.
	CardFooter []string `yaml:"card_footer"`
	// CardAvatar is the file property with the photo of the footer's person.
	CardAvatar string `yaml:"card_avatar"`
}

// EntityType is `ui.deck.types.<entity type>:`.
type EntityType struct {
	// Marker is the enum property whose value marks an entity of this type
	// where another entity shows it as a tag. `styles:` gives its look.
	Marker string `yaml:"marker"`
}

// List is `ui.deck.lists.<list>:`.
type List struct {
	// ListedGroupsOnly shows the groups of the list's `group_by.groups:`, in
	// that order. Another value gets a group at the end, and only when a row
	// has it, so no row is hidden.
	ListedGroupsOnly bool `yaml:"listed_groups_only"`
	// AddLabel is the text of the add control; empty keeps the default.
	AddLabel string `yaml:"add_label"`
	// HideCheckboxes turns row selection off, and the bulk actions with it.
	HideCheckboxes bool `yaml:"hide_checkboxes"`
	// PlainLinks shows links in the text color instead of the accent color.
	PlainLinks bool `yaml:"plain_links"`
}

// The range `ui.deck.font_scale:` accepts.
const (
	minFontScale = 0.8
	maxFontScale = 1.5
)

// EntityPage is `ui.deck.entity_pages.<entity type>:`.
type EntityPage struct {
	Release *Release `yaml:"release"`
	// CompactHeader draws Edit as an icon and puts the other actions in the
	// "more actions" menu, also where the full row fits.
	CompactHeader bool `yaml:"compact_header"`
	// CommentsOpen opens the comment panel with the page.
	CommentsOpen bool `yaml:"comments_open"`
	// BodyCommentsOnly offers new comments on the body only, not on fields or
	// sections. The server still accepts them.
	BodyCommentsOnly bool `yaml:"body_comments_only"`
	// SingleColumn puts every field on a line of its own, its label at the
	// left and its value at the right.
	SingleColumn bool `yaml:"single_column"`
	// SubtleBodyHeading draws the heading of the body as a label.
	SubtleBodyHeading bool `yaml:"subtle_body_heading"`
	// IconBar replaces the navigation bar and the header buttons with one bar
	// of icons above the title.
	IconBar bool `yaml:"icon_bar"`
	// TaskSections is keyed by the `source:` of a section of the page.
	TaskSections map[string]TaskSection `yaml:"task_sections"`
	// ParentLine shows a section as a line above the title; nil keeps every
	// section in place.
	ParentLine *ParentLine `yaml:"parent_line"`
}

// ParentLine is `ui.deck.entity_pages.<entity type>.parent_line:`.
type ParentLine struct {
	// Source is the `source:` of a `display: cards` section of the page.
	Source string `yaml:"source"`
	// Relation is the incoming relation behind the section. It lets the page
	// offer to remove the link; empty offers nothing.
	Relation string `yaml:"relation"`
}

// Form is `ui.deck.forms.<form>:`.
type Form struct {
	// TemplateLabel replaces the label "Template" of the template selector.
	TemplateLabel string `yaml:"template_label"`
	// TemplateSelect is false to hide the template selector. The form still
	// starts from the template it selects by default.
	TemplateSelect *bool `yaml:"template_select"`
	// AddAnother is false to hide "Create & add another".
	AddAnother *bool `yaml:"add_another"`
	// RelationFromParent maps an incoming relation field of the form to an
	// incoming relation of the entity the new one is created under, whose
	// sources are the field's default.
	RelationFromParent map[string]string `yaml:"relation_from_parent"`
}

// Checklist is one entry of `ui.deck.checklists:`: a dashboard's table card
// over List that shows a checkbox, a title and a date per row. Ticking a row
// writes Done to Property.
type Checklist struct {
	// Dashboard names an entry of `dashboards:`; empty is the default
	// dashboard.
	Dashboard string `yaml:"dashboard"`
	List      string `yaml:"list"`
	Property  string `yaml:"property"`
	Done      string `yaml:"done"`
	// Date is the card column shown at the right; empty shows no date.
	Date string `yaml:"date"`
}

// DotColorNames are the names `ui.deck.dot_colors:` accepts.
var DotColorNames = []string{"grey", "red", "orange", "green", "blue", "purple"}

// The keys each block accepts.
var (
	boardKeys      = []string{"hide_card_ids", "add_label", "card_footer", "card_avatar"}
	entityTypeKeys = []string{"marker"}
	listKeys       = []string{"listed_groups_only", "add_label", "hide_checkboxes", "plain_links"}
	entityPageKeys = []string{"release", "compact_header", "comments_open", "body_comments_only", "single_column", "subtle_body_heading", "icon_bar", "task_sections", "parent_line"}
	parentLineKeys = []string{"source", "relation"}
	formKeys       = []string{"template_label", "template_select", "add_another", "relation_from_parent"}
	checklistKeys  = []string{"dashboard", "list", "property", "done", "date"}
)

// hexColor is the one color notation accepted. The SPA writes the value
// into a style, so the pattern must match the whole string.
var hexColor = regexp.MustCompile(`\A#[0-9A-Fa-f]{6}\z`)

func validateSettings(ui Config, cfg *uiconf.Config) []string {
	var errs []string
	for _, id := range slices.Sorted(maps.Keys(ui.Boards)) {
		if _, ok := cfg.ViewEntityType("kanban", id); !ok {
			errs = append(errs, fmt.Sprintf("boards: references unknown kanban %q", id))
		}
		errs = append(errs, validateCardLayout("boards."+id, ui.Boards[id])...)
	}
	for _, id := range slices.Sorted(maps.Keys(ui.Lists)) {
		if _, _, ok := cfg.ListAssign(id); !ok {
			errs = append(errs, fmt.Sprintf("lists: references unknown list %q", id))
		}
	}
	for _, id := range slices.Sorted(maps.Keys(ui.Types)) {
		if strings.TrimSpace(ui.Types[id].Marker) == "" {
			errs = append(errs, fmt.Sprintf("types.%s: marker is required", id))
		}
	}
	if s := ui.FontScale; s != nil && !validFontScale(*s) {
		errs = append(errs, fmt.Sprintf("font_scale: must be from %v to %v", minFontScale, maxFontScale))
	}
	for _, name := range slices.Sorted(maps.Keys(ui.DotColors)) {
		if !slices.Contains(DotColorNames, name) {
			errs = append(errs, fmt.Sprintf("dot_colors: unknown color %q (valid: %s)", name,
				strings.Join(DotColorNames, ", ")))
			continue
		}
		if !hexColor.MatchString(ui.DotColors[name]) {
			errs = append(errs, fmt.Sprintf("dot_colors.%s: %q must be a color such as \"#24C067\"", name,
				ui.DotColors[name]))
		}
	}
	for _, id := range slices.Sorted(maps.Keys(ui.Forms)) {
		if _, ok := cfg.FormEntityType(id); !ok {
			errs = append(errs, fmt.Sprintf("forms: references unknown form %q", id))
		}
		errs = append(errs, validateForm("forms."+id, ui.Forms[id])...)
	}
	errs = append(errs, validateTaskSections(ui.EntityPages)...)
	for _, id := range slices.Sorted(maps.Keys(ui.EntityPages)) {
		if r := ui.EntityPages[id].Release; r != nil {
			if err := r.validate(); err != nil {
				errs = append(errs, "entity_pages."+id+".release: "+err.Error())
			}
		}
		if p := ui.EntityPages[id].ParentLine; p != nil && isBlank(p.Source) {
			errs = append(errs, fmt.Sprintf("entity_pages.%s.parent_line: source is required", id))
		}
	}
	return append(errs, validateChecklists(ui.Checklists, cfg)...)
}

// unknownParentLineKeys reports the unknown keys in the parent lines of v, the
// raw `entity_pages:`.
func unknownParentLineKeys(v any) []string {
	pages, _ := v.(map[string]any)
	errs := make([]string, 0, len(pages))
	for _, id := range slices.Sorted(maps.Keys(pages)) {
		page, _ := pages[id].(map[string]any)
		line, _ := page["parent_line"].(map[string]any)
		errs = append(errs, uiconf.UnknownKeysIn("entity_pages."+id+".parent_line", line, parentLineKeys)...)
	}
	return errs
}

func validateForm(at string, f Form) []string {
	if f.TemplateLabel == "" && f.TemplateSelect == nil && f.AddAnother == nil && len(f.RelationFromParent) == 0 {
		return []string{fmt.Sprintf("%s: sets nothing (valid keys: %s)", at, strings.Join(formKeys, ", "))}
	}
	var errs []string
	if f.TemplateLabel != "" {
		if strings.TrimSpace(f.TemplateLabel) == "" {
			errs = append(errs, at+": template_label is blank")
		}
		if f.TemplateSelect != nil && !*f.TemplateSelect {
			errs = append(errs, at+": template_label has no effect with template_select: false")
		}
	}
	for _, rel := range slices.Sorted(maps.Keys(f.RelationFromParent)) {
		if strings.TrimSpace(rel) == "" || strings.TrimSpace(f.RelationFromParent[rel]) == "" {
			errs = append(errs, fmt.Sprintf("%s.relation_from_parent: %q must name a relation of the form and one of the parent", at, rel))
		}
	}
	return errs
}

// CheckRelations returns the entries of RelationFromParent that fit a form
// with the incoming relation fields incoming and a schema with relations, and
// an error that names the others. The load-time validator cannot read either,
// so this runs when the UI requests its config.
//
// Nil: incoming and relations accepted, and fit no entry.
func (f Form) CheckRelations(incoming, relations []string) (map[string]string, error) {
	var errs []error
	fits := map[string]string{}
	for _, rel := range slices.Sorted(maps.Keys(f.RelationFromParent)) {
		parent := f.RelationFromParent[rel]
		switch {
		case !slices.Contains(incoming, rel):
			errs = append(errs, fmt.Errorf("relation_from_parent: the form has no incoming relation field %q", rel))
		case !slices.Contains(relations, parent):
			errs = append(errs, fmt.Errorf("relation_from_parent.%s: references unknown relation %q", rel, parent))
		default:
			fits[rel] = parent
		}
	}
	return fits, errors.Join(errs...)
}

// CheckEntityTypes reports the keys of `ui.deck.entity_pages:` that types,
// the entity types of the schema, lacks. The load-time validator cannot read
// the schema, so this runs when the UI requests its config.
//
// Nil: types accepted, and every key is unknown.
func (c Config) CheckEntityTypes(types []string) error {
	var errs []error
	for _, id := range slices.Sorted(maps.Keys(c.EntityPages)) {
		if !slices.Contains(types, id) {
			errs = append(errs, fmt.Errorf("ui.deck.entity_pages: references unknown entity type %q", id))
		}
	}
	return errors.Join(errs...)
}

// validateChecklists checks what cfg alone can tell. The card, its columns
// and the schema are not readable here; see [Checklist.Check].
func validateChecklists(lists []Checklist, cfg *uiconf.Config) []string {
	var errs []string
	seen := map[[2]string]bool{}
	for i, c := range lists {
		at := fmt.Sprintf("checklists[%d]", i)
		if c.Dashboard != "" {
			if _, ok := cfg.ViewEntityType("dashboard", c.Dashboard); !ok {
				errs = append(errs, fmt.Sprintf("%s: references unknown dashboard %q", at, c.Dashboard))
			}
		}
		if c.List == "" {
			errs = append(errs, at+": list is required")
		} else if _, _, ok := cfg.ListAssign(c.List); !ok {
			errs = append(errs, fmt.Sprintf("%s: references unknown list %q", at, c.List))
		}
		if c.Property == "" {
			errs = append(errs, at+": property is required")
		}
		if c.Done == "" {
			errs = append(errs, at+": done is required")
		}
		key := [2]string{c.Dashboard, c.List}
		if seen[key] {
			errs = append(errs, fmt.Sprintf("%s: list %q is already a checklist on this dashboard", at, c.List))
		}
		seen[key] = true
	}
	return errs
}

// Check reports why c does not fit cards, the cards of its dashboard, or
// values, the allowed values per property name; nil when it fits.
//
// Nil: cards and values accepted, and fit no checklist.
func (c Checklist) Check(cards []uiconf.DashboardCard, values map[string][]string) error {
	i := slices.IndexFunc(cards, func(card uiconf.DashboardCard) bool {
		return card.List == c.List && card.Display == "table"
	})
	if i < 0 {
		return fmt.Errorf("the dashboard has no table card with list %q", c.List)
	}
	isDate := func(col uiconf.ListColumn) bool { return col.Property == c.Date }
	if c.Date != "" && !slices.ContainsFunc(cards[i].Columns, isDate) {
		return fmt.Errorf("date %q is not a column of the card with list %q", c.Date, c.List)
	}
	allowed, ok := values[c.Property]
	if !ok {
		return fmt.Errorf("unknown property %q", c.Property)
	}
	if !slices.Contains(allowed, c.Done) {
		return fmt.Errorf("%q is not a value of property %q", c.Done, c.Property)
	}
	return nil
}

// validFontScale reports whether s is in range; NaN is not.
func validFontScale(s float64) bool { return s >= minFontScale && s <= maxFontScale }

// CheckGroups reports why `listed_groups_only` of l does not fit groupBy, the
// grouping of the list, or values, the allowed values per property name; nil
// when it fits.
//
// Nil: groupBy and values accepted, and fit no list.
func (l List) CheckGroups(groupBy *uiconf.ListGroupBy, values map[string][]string) error {
	switch {
	case groupBy == nil:
		return errors.New("the list has no group_by")
	case len(groupBy.Groups) == 0:
		return errors.New("group_by has no groups")
	case len(values[groupBy.Property]) == 0:
		return fmt.Errorf("%q is not a property with a choice list", groupBy.Property)
	}
	for _, g := range groupBy.Groups {
		if !slices.Contains(values[groupBy.Property], g.Value) {
			return fmt.Errorf("%q is not a value of property %q", g.Value, groupBy.Property)
		}
	}
	return nil
}

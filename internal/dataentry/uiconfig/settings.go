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
	// PlainLinks shows links in the text colour instead of the accent colour.
	PlainLinks bool `yaml:"plain_links"`
}

// The range `ui.deck.font_scale:` accepts.
const (
	minFontScale = 0.8
	maxFontScale = 1.5
)

// EntityPage is `ui.deck.entity_pages.<entity type>:`.
type EntityPage struct {
	// CompactHeader draws Edit as an icon and puts the other actions in the
	// "more actions" menu, also where the full row fits.
	CompactHeader bool `yaml:"compact_header"`
	// CommentsOpen opens the comment panel with the page.
	CommentsOpen bool `yaml:"comments_open"`
}

// Form is `ui.deck.forms.<form>:`.
type Form struct {
	// TemplateLabel replaces the label "Template" of the template selector.
	TemplateLabel string `yaml:"template_label"`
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
	entityPageKeys = []string{"compact_header", "comments_open"}
	formKeys       = []string{"template_label"}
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
	// Written this way round so that NaN is refused too.
	if s := ui.FontScale; s != nil && !(*s >= minFontScale && *s <= maxFontScale) {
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
		if strings.TrimSpace(ui.Forms[id].TemplateLabel) == "" {
			errs = append(errs, fmt.Sprintf("forms.%s: template_label is required", id))
		}
	}
	return append(errs, validateChecklists(ui.Checklists, cfg)...)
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

// Package uiconfig reads Deck's block of app.yaml, `ui.deck:`, which
// holds `quick_entry:`, `about:` and the display settings in settings.go.
// The API config package keeps the block as a raw [uiconf.UISection]; this
// package gives it its shape and its checks, and registers those checks
// with [uiconf.RegisterUI] under the name "deck" so the one validation
// entry point still covers every key.
package uiconfig

import (
	"errors"
	"fmt"
	"maps"
	"slices"
	"strings"

	"github.com/Sourcehaven-BV/rela/pkg/uihost/uiconf"
)

// UIName is the name Deck registers under: its block is `ui.deck:`.
const UIName = "deck"

func init() {
	uiconf.RegisterUI(UIName, validate)
}

// Config is Deck's part of one app.yaml.
type Config struct {
	// QuickEntry is nil when `ui.deck.quick_entry:` is not set.
	QuickEntry *QuickEntry
	About      AboutConfig
	// Boards, Lists, EntityPages, Types and Forms are keyed by kanban id, list
	// id, entity type (both) and form id.
	Boards      map[string]Board
	Lists       map[string]List
	EntityPages map[string]EntityPage
	Types       map[string]EntityType
	// DotColors maps a name of [DotColorNames] to a #rrggbb color.
	DotColors  map[string]string
	Forms      map[string]Form
	Checklists []Checklist
	// FontScale multiplies every text size; nil when not set.
	FontScale *float64
	// HideChanges leaves the change list off every entity page. The history
	// itself, and the way to it in the menu, stay.
	HideChanges bool
}

// deckKeys are the keys `ui.deck:` accepts.
var deckKeys = []string{
	"quick_entry", "about", "boards", "entity_pages", "dot_colors", "forms", "checklists",
	"lists", "font_scale", "types", "hide_changes",
}

// block is `ui.deck:` with each key still raw.
type block struct {
	QuickEntry  uiconf.UISection `yaml:"quick_entry"`
	About       uiconf.UISection `yaml:"about"`
	Boards      uiconf.UISection `yaml:"boards"`
	EntityPages uiconf.UISection `yaml:"entity_pages"`
	DotColors   uiconf.UISection `yaml:"dot_colors"`
	Forms       uiconf.UISection `yaml:"forms"`
	Checklists  uiconf.UISection `yaml:"checklists"`
	Lists       uiconf.UISection `yaml:"lists"`
	FontScale   uiconf.UISection `yaml:"font_scale"`
	Types       uiconf.UISection `yaml:"types"`
	HideChanges uiconf.UISection `yaml:"hide_changes"`
}

// Of decodes `ui.deck:` of cfg. The block passed validation when cfg
// loaded, so an error here means cfg was built without validation.
//
// Nil: accepted, and gives the zero Config.
func Of(cfg *uiconf.Config) (Config, error) {
	if cfg == nil {
		return Config{}, nil
	}
	out, err := decode(cfg.UI(UIName))
	if err != nil {
		return Config{}, errors.New(uiconf.UIMessagePath(UIName, err.Error()))
	}
	return out, nil
}

// QuickEntryOf decodes only `quick_entry:` of sec, the `ui.deck:` block,
// so a bad `about:` cannot take the hotkey away. Nil: when it is not set.
func QuickEntryOf(sec uiconf.UISection) (*QuickEntry, error) {
	b, err := decodeBlock(sec)
	if err != nil {
		return nil, errors.New(uiconf.UIMessagePath(UIName, err.Error()))
	}
	q, err := decodeQuickEntry(b)
	if err != nil {
		return nil, errors.New(uiconf.UIMessagePath(UIName, err.Error()))
	}
	return q, nil
}

// decode decodes sec. An error names the key it is about, relative to
// `ui.deck:`, or starts with ":" when it is about the block.
func decode(sec uiconf.UISection) (Config, error) {
	b, err := decodeBlock(sec)
	if err != nil {
		return Config{}, err
	}
	var out Config
	if out.QuickEntry, err = decodeQuickEntry(b); err != nil {
		return Config{}, err
	}
	for _, part := range []struct {
		key string
		sec uiconf.UISection
		out any
	}{
		{"about", b.About, &out.About},
		{"boards", b.Boards, &out.Boards},
		{"entity_pages", b.EntityPages, &out.EntityPages},
		{"dot_colors", b.DotColors, &out.DotColors},
		{"forms", b.Forms, &out.Forms},
		{"checklists", b.Checklists, &out.Checklists},
		{"lists", b.Lists, &out.Lists},
		{"font_scale", b.FontScale, &out.FontScale},
		{"types", b.Types, &out.Types},
		{"hide_changes", b.HideChanges, &out.HideChanges},
	} {
		if err := part.sec.Decode(part.out); err != nil {
			return Config{}, fmt.Errorf("%s: %w", part.key, err)
		}
	}
	return out, nil
}

func decodeBlock(sec uiconf.UISection) (block, error) {
	var b block
	if err := sec.Decode(&b); err != nil {
		return block{}, fmt.Errorf(": %w", err)
	}
	return b, nil
}

func decodeQuickEntry(b block) (*QuickEntry, error) {
	if b.QuickEntry.IsZero() {
		return nil, nil //nolint:nilnil // an unset block has no quick entry
	}
	var q QuickEntry
	if err := b.QuickEntry.Decode(&q); err != nil {
		return nil, fmt.Errorf("quick_entry: %w", err)
	}
	return &q, nil
}

// validate is the [uiconf.UIValidator] of this package. Its messages are
// relative to `ui.deck:`.
func validate(sec uiconf.UISection, cfg *uiconf.Config) []string {
	ui, err := decode(sec)
	if err != nil {
		return []string{err.Error()}
	}
	errs := unknownKeys(sec)
	errs = append(errs, validateQuickEntry(ui.QuickEntry, cfg)...)
	errs = append(errs, validateAbout(ui.About)...)
	return append(errs, validateSettings(ui, cfg)...)
}

// unknownKeys reports keys under `ui.deck:` and the blocks in it that this
// package does not define. The
// decoder ignores unknown keys, so a typo such as `vers:` would silently
// show nothing.
func unknownKeys(sec uiconf.UISection) []string {
	var root any
	if err := sec.Decode(&root); err != nil {
		return nil
	}
	if errs := nonTextKeys("", root); len(errs) > 0 {
		return errs
	}
	raw, _ := root.(map[string]any)
	errs := uiconf.UnknownKeysIn("", raw, deckKeys)
	if q, ok := raw["quick_entry"].(map[string]any); ok {
		errs = append(errs, uiconf.UnknownKeysIn("quick_entry", q, quickEntryKeys)...)
		errs = append(errs, uiconf.UnknownKeysInList("quick_entry.targets", q["targets"], quickEntryTargetKeys)...)
	}
	about, _ := raw["about"].(map[string]any)
	errs = append(errs, uiconf.UnknownKeysIn("about", about, aboutKeys)...)
	errs = append(errs, uiconf.UnknownKeysInList("about.links", about["links"], aboutLinkKeys)...)
	errs = append(errs, unknownEntryKeys("boards", raw["boards"], boardKeys)...)
	errs = append(errs, unknownEntryKeys("lists", raw["lists"], listKeys)...)
	errs = append(errs, unknownEntryKeys("entity_pages", raw["entity_pages"], entityPageKeys)...)
	errs = append(errs, unknownEntryKeys("types", raw["types"], entityTypeKeys)...)
	errs = append(errs, unknownTaskSectionKeys(raw["entity_pages"])...)
	errs = append(errs, unknownParentLineKeys(raw["entity_pages"])...)
	errs = append(errs, unknownEntryKeys("forms", raw["forms"], formKeys)...)
	return append(errs, uiconf.UnknownKeysInList("checklists", raw["checklists"], checklistKeys)...)
}

// nonTextKeys reports the keys in v, at path, that are not text, such as an
// unquoted number. YAML decodes a map with such a key to another Go type,
// which would hide the unknown keys in it.
func nonTextKeys(path string, v any) []string {
	var errs []string
	switch v := v.(type) {
	case map[any]any:
		for k := range v {
			if _, ok := k.(string); !ok {
				errs = append(errs, fmt.Sprintf("%s: key %v must be text, put it in quotes", path, k))
			}
		}
		slices.Sort(errs)
	case map[string]any:
		for _, k := range slices.Sorted(maps.Keys(v)) {
			errs = append(errs, nonTextKeys(strings.TrimPrefix(path+"."+k, "."), v[k])...)
		}
	case []any:
		for i, item := range v {
			errs = append(errs, nonTextKeys(fmt.Sprintf("%s[%d]", path, i), item)...)
		}
	}
	return errs
}

// unknownEntryKeys reports, for each entry of the map v under prefix, the
// keys valid lacks.
func unknownEntryKeys(prefix string, v any, valid []string) []string {
	entries, _ := v.(map[string]any)
	errs := make([]string, 0, len(entries))
	for _, id := range slices.Sorted(maps.Keys(entries)) {
		entry, _ := entries[id].(map[string]any)
		errs = append(errs, uiconf.UnknownKeysIn(prefix+"."+id, entry, valid)...)
	}
	return errs
}

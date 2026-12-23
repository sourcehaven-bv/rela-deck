package uiconfig

import (
	"errors"
	"fmt"
	"slices"
	"strings"

	"github.com/Sourcehaven-BV/rela/pkg/uihost/uiconf"
)

// commentsField is the name of a `comments: true` card field in
// `card_footer:`.
const commentsField = "comments"

// validateCardLayout checks the card settings of b, at path at, as far as b
// alone can tell. The card and the schema are not readable here; see
// [Board.CheckCard] and [EntityType.Check].
func validateCardLayout(at string, b Board) []string {
	var errs []string
	if b.CardFooter != nil && len(b.CardFooter) == 0 {
		errs = append(errs, at+".card_footer: name at least one card field")
	}
	for i, name := range b.CardFooter {
		if strings.TrimSpace(name) == "" {
			errs = append(errs, fmt.Sprintf("%s.card_footer[%d]: is empty", at, i))
		} else if slices.Contains(b.CardFooter[:i], name) {
			errs = append(errs, fmt.Sprintf("%s.card_footer[%d]: %q is listed twice", at, i, name))
		}
	}
	if b.CardAvatar != "" && len(b.CardFooter) == 0 {
		errs = append(errs, at+": card_avatar needs card_footer")
	}
	return errs
}

// CheckCard reports why the card settings of b do not fit fields, the fields
// of the board's card, or properties, the property names of the schema; nil
// when they fit. A footer name must mean exactly one field, and one of them
// at most is a person: a relation shown by title.
//
// Nil: fields and properties accepted, and fit no card settings.
func (b Board) CheckCard(fields []uiconf.KanbanCardField, properties []string) error {
	people := 0
	for _, name := range b.CardFooter {
		var found []uiconf.KanbanCardField
		for _, f := range fields {
			if cardFieldName(f) == name {
				found = append(found, f)
			}
		}
		switch {
		case len(found) == 0:
			return fmt.Errorf("card_footer: %q is not a field of the card", name)
		case len(found) > 1:
			return fmt.Errorf("card_footer: %q is more than one field of the card", name)
		case found[0].Relation != "" && found[0].Property != "":
			return fmt.Errorf("card_footer: %q shows a property of related entities, which fits only a row", name)
		case found[0].Relation != "" && found[0].Display == "":
			people++
		}
	}
	if people > 1 {
		return fmt.Errorf("card_footer: names %d relations shown by title, and the footer has room for one", people)
	}
	if b.CardAvatar == "" {
		return nil
	}
	if people == 0 {
		return errors.New("card_avatar: card_footer has no relation shown by title")
	}
	if !slices.Contains(properties, b.CardAvatar) {
		return fmt.Errorf("card_avatar: %q is not a property", b.CardAvatar)
	}
	return nil
}

// cardFieldName is the name of f in `card_footer:`. A busy field has none,
// so it is always a row.
func cardFieldName(f uiconf.KanbanCardField) string {
	switch {
	case f.Comments:
		return commentsField
	case f.Relation != "":
		return f.Relation
	default:
		return f.Property
	}
}

// Check reports why t does not fit entity type id, given types, the entity
// types of the schema, and values, the allowed values per property name; nil
// when it fits.
//
// Nil: types and values accepted, and fit no entity type.
func (t EntityType) Check(id string, types []string, values map[string][]string) error {
	if !slices.Contains(types, id) {
		return fmt.Errorf("unknown entity type %q", id)
	}
	if len(values[t.Marker]) == 0 {
		return fmt.Errorf("marker %q is not an enum property", t.Marker)
	}
	return nil
}

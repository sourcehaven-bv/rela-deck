package uiconfig

import (
	"errors"
	"fmt"
	"maps"
	"slices"
	"strings"

	"github.com/Sourcehaven-BV/rela/pkg/uihost/uiconf"
)

// TaskSection is `ui.deck.entity_pages.<entity type>.task_sections.<source>:`.
// It shows the `display: table` section over the collection source as a list
// of tasks. Status, Date and Person must be columns of that section.
type TaskSection struct {
	Status string `yaml:"status"`
	// Done holds the values of Status that mean the task is done.
	Done []string `yaml:"done"`
	// Date is the property with the deadline; empty shows no date.
	Date string `yaml:"date"`
	// Person is the relation shown after the date; empty shows no person.
	Person string `yaml:"person"`
	// AddLabel is the text of the add control; empty keeps the default.
	AddLabel string `yaml:"add_label"`
}

var taskSectionKeys = []string{"status", "done", "date", "person", "add_label"}

func validateTaskSections(pages map[string]EntityPage) []string {
	var errs []string
	for _, id := range slices.Sorted(maps.Keys(pages)) {
		sections := pages[id].TaskSections
		for _, source := range slices.Sorted(maps.Keys(sections)) {
			at := fmt.Sprintf("entity_pages.%s.task_sections.%s", id, source)
			s := sections[source]
			if s.Status == "" {
				errs = append(errs, at+": status is required")
			}
			if len(s.Done) == 0 || slices.ContainsFunc(s.Done, isBlank) {
				errs = append(errs, at+": done must list one or more values")
			}
		}
	}
	return errs
}

func isBlank(s string) bool { return strings.TrimSpace(s) == "" }

// unknownTaskSectionKeys reports the unknown keys in the task sections of v,
// the raw `entity_pages:`.
func unknownTaskSectionKeys(v any) []string {
	pages, _ := v.(map[string]any)
	errs := make([]string, 0, len(pages))
	for _, id := range slices.Sorted(maps.Keys(pages)) {
		page, _ := pages[id].(map[string]any)
		errs = append(errs, unknownEntryKeys("entity_pages."+id+".task_sections", page["task_sections"], taskSectionKeys)...)
	}
	return errs
}

// Check reports why s does not fit columns, the columns of its section,
// values, the allowed values per property name, or dates, the date properties;
// nil when it fits.
//
// Nil: columns and values accepted, and fit no task section; dates accepted,
// and fits only a section without a date.
func (s TaskSection) Check(columns []uiconf.ListColumn, values map[string][]string, dates []string) error {
	if s.Date != "" && !slices.Contains(dates, s.Date) {
		return fmt.Errorf("date: %q is not a date property", s.Date)
	}
	for _, col := range columns {
		if col.Render == "input" {
			return fmt.Errorf("column %q is editable", col.Property)
		}
	}
	for _, property := range []string{s.Status, s.Date} {
		has := func(col uiconf.ListColumn) bool { return col.Property == property }
		if property != "" && !slices.ContainsFunc(columns, has) {
			return fmt.Errorf("%q is not a column of the section", property)
		}
	}
	has := func(col uiconf.ListColumn) bool { return col.Relation == s.Person }
	if s.Person != "" && !slices.ContainsFunc(columns, has) {
		return fmt.Errorf("relation %q is not a column of the section", s.Person)
	}
	title := func(col uiconf.ListColumn) bool {
		if col.Relation != "" {
			return col.Relation != s.Person
		}
		return col.Property != s.Status && col.Property != s.Date
	}
	if !slices.ContainsFunc(columns, title) {
		return errors.New("the section has no other column to use as the title")
	}
	for _, done := range s.Done {
		if !slices.Contains(values[s.Status], done) {
			return fmt.Errorf("%q is not a value of property %q", done, s.Status)
		}
	}
	return nil
}

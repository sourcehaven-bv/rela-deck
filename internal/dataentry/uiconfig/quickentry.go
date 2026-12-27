package uiconfig

import (
	"fmt"
	"maps"
	"regexp"
	"slices"
	"strconv"
	"strings"

	"github.com/Sourcehaven-BV/rela/pkg/uihost/uiconf"
)

// quickEntryModifiers and the key rules in quickEntryKey are a subset of the
// names the desktop's Wails accelerator parser accepts, so a shortcut that
// validates here also registers there.
var quickEntryModifiers = map[string]bool{
	"cmdorctrl": true, "cmd": true, "command": true, "ctrl": true,
	"alt": true, "option": true, "optionoralt": true, "shift": true, "super": true,
}

// quickEntrySPAKey opens quick entry in the SPA (useKeyboardShortcuts.ts).
const quickEntrySPAKey = "q"

// quickEntryKeys are the keys `ui.deck.quick_entry:` accepts.
var quickEntryKeys = []string{"form", "list", "shortcut", "targets"}

// quickEntryTargetKeys are the keys one `targets:` entry accepts.
var quickEntryTargetKeys = []string{"prefix", "form", "list"}

// quickEntryPrefix is one word. The palette splits "<prefix>: <text>" with the
// same character set (frontend/src/utils/capturePrefix.ts).
var quickEntryPrefix = regexp.MustCompile(`^[A-Za-z0-9_-]+$`)

// validateQuickEntry checks the `ui.deck.quick_entry:` block
// (TKT-24L1H36): its form or its targets, and that the shortcut is an
// accelerator the desktop app can register.
func validateQuickEntry(q *QuickEntry, cfg *uiconf.Config) []string {
	if q == nil {
		return nil
	}
	var errs []string
	if q.Targets == nil {
		errs = validateCaptureForm("quick_entry", q.Form, q.List, cfg)
	} else {
		errs = validateQuickEntryTargets(q, cfg)
	}
	keys := cfg.ActionKeys()
	for _, id := range slices.Sorted(maps.Keys(keys)) {
		if keys[id] == quickEntrySPAKey {
			errs = append(errs, fmt.Sprintf(
				"quick_entry: key %q, which opens quick entry, is declared by action %q; pick another key for the action",
				keys[id], id))
		}
	}
	if q.Shortcut != "" {
		if err := checkAccelerator(q.Shortcut); err != "" {
			errs = append(errs, fmt.Sprintf("quick_entry: shortcut %q: %s", q.Shortcut, err))
		}
	}
	return errs
}

// validateCaptureForm checks one form and its optional list, at the config
// path where: both exist, and the list has an `assign:` over the form's
// entity type.
func validateCaptureForm(where, form, list string, cfg *uiconf.Config) []string {
	if form == "" {
		return []string{where + ": form is required"}
	}
	var errs []string
	formType, ok := cfg.FormEntityType(form)
	if !ok {
		errs = append(errs, fmt.Sprintf("%s: references unknown form %q", where, form))
	}
	if list == "" {
		return errs
	}
	listType, hasAssign, found := cfg.ListAssign(list)
	switch {
	case !found:
		errs = append(errs, fmt.Sprintf("%s: references unknown list %q", where, list))
	case !hasAssign:
		errs = append(errs, fmt.Sprintf("%s: list %q has no assign: block to take defaults from", where, list))
	case ok && listType != formType:
		errs = append(errs, fmt.Sprintf(
			"%s: list %q is over %q but form %q creates %q", where, list, listType, form, formType))
	}
	return errs
}

// validateQuickEntryTargets checks `targets:` (TKT-912LF9). Each target names
// its own prefix, unique ignoring case, and replaces the single form and list.
func validateQuickEntryTargets(q *QuickEntry, cfg *uiconf.Config) []string {
	var errs []string
	if q.Form != "" || q.List != "" {
		errs = append(errs, "quick_entry: use either form and list, or targets, not both")
	}
	if len(q.Targets) == 0 {
		errs = append(errs, "quick_entry: targets is empty; name at least one target or remove it")
	}
	seen := map[string]bool{}
	for i, target := range q.Targets {
		where := fmt.Sprintf("quick_entry.targets[%d]", i)
		folded := strings.ToLower(target.Prefix)
		switch {
		case target.Prefix == "":
			errs = append(errs, where+": prefix is required")
		case !quickEntryPrefix.MatchString(target.Prefix):
			errs = append(errs, fmt.Sprintf(
				"%s: prefix %q must be one word of letters, digits, - or _", where, target.Prefix))
		case seen[folded]:
			errs = append(errs, fmt.Sprintf("%s: prefix %q is used twice; case does not count", where, target.Prefix))
		}
		seen[folded] = true
		errs = append(errs, validateCaptureForm(where, target.Form, target.List, cfg)...)
	}
	return errs
}

// checkAccelerator returns why s is not a usable hotkey, or "" when it is:
// one or more modifiers and one key, joined by "+".
func checkAccelerator(s string) string {
	parts := strings.Split(strings.ToLower(s), "+")
	key := parts[len(parts)-1]
	mods := parts[:len(parts)-1]
	if len(mods) == 0 {
		return "needs at least one modifier, for example CmdOrCtrl+Shift+Space"
	}
	for _, m := range mods {
		if !quickEntryModifiers[m] {
			return fmt.Sprintf("unknown modifier %q", m)
		}
	}
	if !quickEntryKey(key) {
		return fmt.Sprintf("unknown key %q; use a letter, a digit, F1 to F12 or Space", key)
	}
	// why: the shortcut is OS-wide; Cmd+V alone would take it from every app.
	if !strings.HasPrefix(key, "f") || len(key) == 1 {
		if !slices.ContainsFunc(mods, func(m string) bool { return quickEntryShiftAlt[m] }) {
			return "a letter, digit or Space needs Shift or Alt too, so it does not take a key other applications use"
		}
	}
	return ""
}

// quickEntryShiftAlt are the modifiers that keep a shortcut clear of the
// common Cmd/Ctrl editing keys.
var quickEntryShiftAlt = map[string]bool{"shift": true, "alt": true, "option": true, "optionoralt": true}

func quickEntryKey(k string) bool {
	switch {
	case k == "space":
		return true
	case len(k) == 1:
		return (k[0] >= 'a' && k[0] <= 'z') || (k[0] >= '0' && k[0] <= '9')
	case len(k) >= 2 && len(k) <= 3 && k[0] == 'f':
		var n int
		if _, err := fmt.Sscanf(k[1:], "%d", &n); err != nil || strconv.Itoa(n) != k[1:] {
			return false
		}
		return n >= 1 && n <= 12
	}
	return false
}

// QuickEntry is the `ui.deck.quick_entry:` block: what a person can capture
// from the palette, opened by a key in the web app and by a global hotkey in
// the desktop app. It has either Form and List, or Targets.
type QuickEntry struct {
	// Form is the form to open, a key of `forms:`.
	Form string `yaml:"form,omitempty"`
	// List optionally names a list whose `assign:` block fills the form's
	// defaults, as for a row created in that list.
	List string `yaml:"list,omitempty"`
	// Shortcut is the desktop hotkey, for example "CmdOrCtrl+Shift+Space".
	// Empty means [DefaultQuickEntryShortcut].
	Shortcut string `yaml:"shortcut,omitempty"`
	// Targets are the forms of a project with several, the default first.
	Targets []QuickEntryTarget `yaml:"targets,omitempty"`
}

// QuickEntryTarget is one form of `targets:`, chosen by typing its prefix.
type QuickEntryTarget struct {
	// Prefix is the word typed before the colon, as in "task: buy milk".
	Prefix string `yaml:"prefix"`
	// Form is the form that creates the item, a key of `forms:`.
	Form string `yaml:"form"`
	// List is as [QuickEntry.List].
	List string `yaml:"list,omitempty"`
}

// DefaultQuickEntryShortcut is the desktop hotkey when `shortcut:` is unset.
const DefaultQuickEntryShortcut = "CmdOrCtrl+Shift+Space"

// Accelerator is the desktop hotkey for this block.
func (q *QuickEntry) Accelerator() string {
	if q.Shortcut == "" {
		return DefaultQuickEntryShortcut
	}
	return q.Shortcut
}

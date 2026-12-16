package main

import (
	"errors"
	"fmt"
	"io/fs"
	"os"
	"path/filepath"
	"strings"
)

const (
	oldConfigName = "data-entry.yaml"
	newConfigName = "app.yaml"
)

// errConfigExists is returned when the rename would replace an app.yaml.
var errConfigExists = errors.New(newConfigName + " already exists")

// isOldConfigError reports whether rela refused to open a project because
// it has only the old config file name.
//
// Nil: accepted — no error is not a refusal.
func isOldConfigError(err error) bool {
	return err != nil && strings.Contains(err.Error(), oldConfigName+" is now "+newConfigName)
}

// oldConfigRoot returns the project folder at or above dir that holds the
// old config file and no app.yaml, or "" when there is none. It stops at the
// first folder that is a project, so it never reaches an unrelated folder.
func oldConfigRoot(dir string) string {
	if info, err := os.Stat(dir); err != nil || !info.IsDir() {
		return ""
	}
	for cur := filepath.Clean(dir); ; {
		if isRelaProject(cur) {
			if hasOldConfigOnly(cur) {
				return cur
			}
			return ""
		}
		parent := filepath.Dir(cur)
		if parent == cur {
			return ""
		}
		cur = parent
	}
}

// hasOldConfigOnly reports whether root holds data-entry.yaml as a file or a
// symlink, and nothing named app.yaml.
func hasOldConfigOnly(root string) bool {
	info, err := os.Lstat(filepath.Join(root, oldConfigName))
	if err != nil || info.IsDir() {
		return false
	}
	_, err = os.Lstat(filepath.Join(root, newConfigName))
	return errors.Is(err, fs.ErrNotExist)
}

// offerConfigRename asks the user to rename the old config file of the
// project at or above dir after rela refused it with openErr. It returns
// whether the file was renamed; an error means the user agreed and the
// rename failed.
func (d *Desktop) offerConfigRename(dir string, openErr error) (bool, error) {
	if !isOldConfigError(openErr) || !d.menuReady.Load() {
		return false, nil
	}
	root := oldConfigRoot(dir)
	if root == "" {
		return false, nil
	}
	ask := d.ask
	if ask == nil {
		ask = d.confirmDialog
	}
	msg := fmt.Sprintf("This project uses the old config file name %s. Rela now reads %s.\n\n"+
		"Rename the file in %s?", oldConfigName, newConfigName, root)
	if !ask("Rename config file", msg, "Rename") {
		return false, nil
	}
	if err := renameNoReplace(filepath.Join(root, oldConfigName), filepath.Join(root, newConfigName)); err != nil {
		return false, fmt.Errorf("could not rename %s to %s in %s: %w", oldConfigName, newConfigName, root, err)
	}
	return true, nil
}

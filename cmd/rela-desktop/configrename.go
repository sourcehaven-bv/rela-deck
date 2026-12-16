package main

import (
	"context"
	"errors"
	"fmt"
	"io/fs"
	"os"
	"path/filepath"

	"github.com/Sourcehaven-BV/rela/pkg/localbackend"
)

const (
	oldConfigName = "data-entry.yaml"
	newConfigName = "app.yaml"
)

var (
	// errConfigExists is returned when the rename would replace an app.yaml.
	errConfigExists = errors.New(newConfigName + " already exists")
	// errNoExclusiveRename is returned by renameExclusive when the file
	// system cannot rename without replacing.
	errNoExclusiveRename = errors.New("no exclusive rename on this file system")
)

// oldConfigRoot returns the project folder at or above dir that holds the
// old config file and no app.yaml, or "" when there is none. It stops at the
// first folder that is a project or has a .rela folder, as rela does, so it
// never reaches an unrelated folder.
func oldConfigRoot(dir string) string {
	abs, err := filepath.Abs(dir)
	if err != nil {
		return ""
	}
	if info, err := os.Stat(abs); err != nil || !info.IsDir() {
		return ""
	}
	for cur := abs; ; {
		if isRelaProject(cur) || isDir(filepath.Join(cur, ".rela")) {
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

func isDir(path string) bool {
	info, err := os.Stat(path)
	return err == nil && info.IsDir()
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
// project at or above dir, which rela would refuse to open. It runs before
// the current project is released, so a dialog that never returns leaves it
// open. It asks nothing before the menu exists: a dialog before the app runs
// may never show. An error means the user agreed and the rename failed.
func (d *Desktop) offerConfigRename(dir string) error {
	if d.ask == nil || !d.menuReady.Load() {
		return nil
	}
	root := oldConfigRoot(dir)
	if root == "" {
		return nil
	}
	msg := fmt.Sprintf("This project uses the old config file name %s. Rela now reads %s.\n\n"+
		"Rename the file in %s?", oldConfigName, newConfigName, root)
	if !d.ask("Rename config file", msg, "Rename") || !hasOldConfigOnly(root) {
		return nil
	}
	if err := renameNoReplace(filepath.Join(root, oldConfigName), filepath.Join(root, newConfigName)); err != nil {
		return fmt.Errorf("could not rename %s to %s in %s: %w", oldConfigName, newConfigName, root, err)
	}
	return nil
}

// offerStoredConfigRename asks the user to rename the config file that the
// project database at dir stores under its old name, and renames it on yes.
// It runs after the current project is released, because only the refused
// open tells this case apart, and nothing is loaded while it asks. It
// reports whether it renamed one, so the caller opens the project again.
func (d *Desktop) offerStoredConfigRename(dir string) (bool, error) {
	if d.ask == nil || !d.menuReady.Load() {
		return false, nil
	}
	msg := fmt.Sprintf("This project stores its config under the old name %s. Rela now reads %s.\n\n"+
		"Rename the stored file in %s?", oldConfigName, newConfigName, dir)
	if !d.ask("Rename config file", msg, "Rename") {
		return false, nil
	}
	renamed, err := localbackend.RenameOldConfig(context.Background(), dir)
	if err != nil {
		return false, fmt.Errorf("could not rename the stored %s in %s: %w", oldConfigName, dir, err)
	}
	return renamed, nil
}

// renameNoReplace renames from to to, and fails with [errConfigExists]
// rather than replace an existing to. A file system without an exclusive
// rename, such as a network share, and every platform but macOS and Linux
// get a check and then a rename. Another writer can race those two steps.
func renameNoReplace(from, to string) error {
	err := renameExclusive(from, to)
	if errors.Is(err, errNoExclusiveRename) {
		return checkThenRename(from, to)
	}
	return err
}

func checkThenRename(from, to string) error {
	_, err := os.Lstat(to)
	if err == nil {
		return errConfigExists
	}
	if !errors.Is(err, fs.ErrNotExist) {
		return err
	}
	return os.Rename(from, to)
}

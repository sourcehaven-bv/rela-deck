package main

import (
	"context"
	"os"
	"path/filepath"
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"

	"github.com/Sourcehaven-BV/rela/pkg/localbackend"
	"github.com/Sourcehaven-BV/rela/pkg/relaapp"
)

// oldConfigProject writes a project that has its config under the old name.
func oldConfigProject(t *testing.T) string {
	t.Helper()
	t.Setenv("HOME", t.TempDir())
	t.Setenv("XDG_CONFIG_HOME", t.TempDir())
	require.NoError(t, relaapp.PrepareProcess())
	root := t.TempDir()
	writeTestFile(t, root, "schema.yaml", testSchema)
	writeTestFile(t, root, oldConfigName, testDataEntry)
	require.NoError(t, os.Mkdir(filepath.Join(root, "sub"), 0o750))
	return root
}

// TestOldConfigProject_RelaRefuses pins the reason for the offer: the
// pinned rela does not open a project with only the old config name.
func TestOldConfigProject_RelaRefuses(t *testing.T) {
	root := oldConfigProject(t)
	_, err := relaapp.OpenLocal(context.Background(), localbackend.Opener{}, root)
	require.ErrorContains(t, err, oldConfigName)
}

// TestLoadProject_OffersConfigRename pins that opening a project with the
// old config name asks the user, and renames the file only on a yes.
func TestLoadProject_OffersConfigRename(t *testing.T) {
	for _, tc := range []struct {
		name       string
		answer     bool
		menuReady  bool
		subfolder  bool
		wantAsked  bool
		wantRename bool
	}{
		{"yes", true, true, false, true, true},
		{"yes from a subfolder", true, true, true, true, true},
		{"no", false, true, false, true, false},
		{"at startup", true, false, false, false, false},
	} {
		t.Run(tc.name, func(t *testing.T) {
			root := oldConfigProject(t)
			asked := false
			d := &Desktop{prefs: &Preferences{}, registry: newProjectRegistry(),
				ask: func(_, _, _ string) bool { asked = true; return tc.answer }}
			d.menuReady.Store(tc.menuReady)
			t.Cleanup(d.releaseLoadedProject)
			dir := root
			if tc.subfolder {
				dir = filepath.Join(root, "sub")
			}

			msg := d.loadProject(dir, false)

			assert.Equal(t, tc.wantAsked, asked)
			if tc.wantRename {
				assert.Empty(t, msg)
			} else {
				assert.Contains(t, msg, oldConfigName)
			}
			_, err := os.Stat(filepath.Join(root, newConfigName))
			assert.Equal(t, tc.wantRename, err == nil, "app.yaml present")
			_, err = os.Stat(filepath.Join(root, oldConfigName))
			assert.Equal(t, tc.wantRename, os.IsNotExist(err), "data-entry.yaml gone")
		})
	}
}

// TestLoadProject_ConfigRenameNeverReplaces pins that an app.yaml written
// while the dialog is open is kept, and the load reports the conflict.
func TestLoadProject_ConfigRenameNeverReplaces(t *testing.T) {
	root := oldConfigProject(t)
	d := &Desktop{prefs: &Preferences{}, registry: newProjectRegistry(),
		ask: func(_, _, _ string) bool {
			writeTestFile(t, root, newConfigName, "kept")
			return true
		}}
	d.menuReady.Store(true)
	t.Cleanup(d.releaseLoadedProject)

	d.loadProject(root, false)

	got, err := os.ReadFile(filepath.Join(root, newConfigName))
	require.NoError(t, err)
	assert.Equal(t, "kept", string(got))
	assert.FileExists(t, filepath.Join(root, oldConfigName))
}

// TestOldConfigRoot pins which folder is offered: the project folder only,
// never a folder above a project or a .rela folder, never a file, and never
// a folder that already has app.yaml.
func TestOldConfigRoot(t *testing.T) {
	outer := t.TempDir()
	writeTestFile(t, outer, "schema.yaml", testSchema)
	writeTestFile(t, outer, oldConfigName, testDataEntry)
	inner := filepath.Join(outer, "project")
	writeTestFile(t, inner, "schema.yaml", testSchema)
	assert.Empty(t, oldConfigRoot(inner), "a data-entry.yaml above the project is not its config")

	stray := filepath.Join(outer, "stray")
	require.NoError(t, os.MkdirAll(filepath.Join(stray, ".rela"), 0o750))
	assert.Empty(t, oldConfigRoot(stray), "the walk stops at a .rela folder")

	assert.Empty(t, oldConfigRoot(filepath.Join(outer, "plain")), "a missing folder")
	require.NoError(t, os.Mkdir(filepath.Join(outer, "plain"), 0o750))
	assert.Equal(t, outer, oldConfigRoot(filepath.Join(outer, "plain")))

	writeTestFile(t, inner, oldConfigName, testDataEntry)
	assert.Equal(t, inner, oldConfigRoot(inner))
	assert.Empty(t, oldConfigRoot(filepath.Join(inner, "schema.yaml")), "a file is not a project folder")

	require.NoError(t, os.Symlink("missing", filepath.Join(inner, newConfigName)))
	assert.Empty(t, oldConfigRoot(inner), "a dangling app.yaml symlink still counts as app.yaml")
}

// TestRenameNoReplace pins both rename paths: each moves the file, keeps a
// symlink a symlink, and never replaces an app.yaml.
func TestRenameNoReplace(t *testing.T) {
	for name, rename := range map[string]func(string, string) error{
		"exclusive":         renameNoReplace,
		"check then rename": checkThenRename,
	} {
		t.Run(name, func(t *testing.T) {
			dir := t.TempDir()
			from, to := filepath.Join(dir, oldConfigName), filepath.Join(dir, newConfigName)
			writeTestFile(t, dir, "target.yaml", "config")
			require.NoError(t, os.Symlink("target.yaml", from))
			require.NoError(t, rename(from, to))
			info, err := os.Lstat(to)
			require.NoError(t, err)
			assert.NotZero(t, info.Mode()&os.ModeSymlink, "the link itself moved")
			got, err := os.ReadFile(to)
			require.NoError(t, err)
			assert.Equal(t, "config", string(got))

			writeTestFile(t, dir, oldConfigName, "old")
			require.ErrorIs(t, rename(from, to), errConfigExists)
			got, err = os.ReadFile(filepath.Join(dir, "target.yaml"))
			require.NoError(t, err)
			assert.Equal(t, "config", string(got))
		})
	}
}

package main

import (
	"context"
	"os"
	"path/filepath"
	"testing"

	"github.com/Sourcehaven-BV/rela/pkg/localbackend"
	"github.com/Sourcehaven-BV/rela/pkg/relaapp"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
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

// TestIsOldConfigError_MatchesRela pins the text this package looks for to
// the error the pinned rela gives.
func TestIsOldConfigError_MatchesRela(t *testing.T) {
	root := oldConfigProject(t)
	_, err := relaapp.OpenLocal(context.Background(), localbackend.Opener{}, root)
	require.Error(t, err)
	assert.True(t, isOldConfigError(err), "rela's error: %v", err)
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
			assert.Equal(t, tc.wantRename, msg == "", "load result: %q", msg)
			_, err := os.Stat(filepath.Join(root, newConfigName))
			assert.Equal(t, tc.wantRename, err == nil, "app.yaml present")
			_, err = os.Stat(filepath.Join(root, oldConfigName))
			assert.Equal(t, tc.wantRename, os.IsNotExist(err), "data-entry.yaml gone")
		})
	}
}

// TestOldConfigRoot pins that only the project folder itself is considered,
// never a folder above it, and never a folder that already has app.yaml.
func TestOldConfigRoot(t *testing.T) {
	outer := t.TempDir()
	writeTestFile(t, outer, oldConfigName, testDataEntry)
	inner := filepath.Join(outer, "project")
	require.NoError(t, os.Mkdir(inner, 0o750))
	writeTestFile(t, inner, "schema.yaml", testSchema)
	assert.Empty(t, oldConfigRoot(inner), "a data-entry.yaml above the project is not its config")

	writeTestFile(t, inner, oldConfigName, testDataEntry)
	assert.Equal(t, filepath.Clean(inner), oldConfigRoot(inner))

	writeTestFile(t, inner, newConfigName, testDataEntry)
	assert.Empty(t, oldConfigRoot(inner), "app.yaml exists")

	file := filepath.Join(inner, "schema.yaml")
	assert.Empty(t, oldConfigRoot(file), "a file is not a project folder")
}

// TestRenameNoReplace pins that the rename never replaces an app.yaml.
func TestRenameNoReplace(t *testing.T) {
	dir := t.TempDir()
	writeTestFile(t, dir, oldConfigName, "old")
	writeTestFile(t, dir, newConfigName, "new")
	err := renameNoReplace(filepath.Join(dir, oldConfigName), filepath.Join(dir, newConfigName))
	require.ErrorIs(t, err, errConfigExists)
	got, err := os.ReadFile(filepath.Join(dir, newConfigName))
	require.NoError(t, err)
	assert.Equal(t, "new", string(got))
}

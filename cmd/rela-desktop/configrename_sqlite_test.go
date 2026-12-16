//go:build sqlite

package main

import (
	"context"
	"database/sql"
	"path/filepath"
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
	_ "modernc.org/sqlite"

	"github.com/Sourcehaven-BV/rela/pkg/localbackend"
)

// oldConfigDocument returns a closed document whose database stores its
// config under the old name only.
func oldConfigDocument(t *testing.T) string {
	t.Helper()
	tmpl := t.TempDir()
	writeTestFile(t, tmpl, "schema.yaml", testSchema)
	writeTestFile(t, tmpl, newConfigName, testDataEntry)
	dest := filepath.Join(t.TempDir(), "Old.rela")
	require.NoError(t, localbackend.NewDocument(context.Background(), tmpl, dest))
	db, err := sql.Open("sqlite", dest)
	require.NoError(t, err)
	res, err := db.Exec(`UPDATE project_files SET path = ? WHERE path = ?`, oldConfigName, newConfigName)
	require.NoError(t, err)
	n, err := res.RowsAffected()
	require.NoError(t, err)
	require.EqualValues(t, 1, n, "the document stores app.yaml")
	require.NoError(t, db.Close())
	return dest
}

// TestLoadProject_OffersStoredConfigRename pins that a document storing the
// old config name opens after the user agrees to rename it, and stays
// refused otherwise.
func TestLoadProject_OffersStoredConfigRename(t *testing.T) {
	for _, tc := range []struct {
		name      string
		answer    bool
		menuReady bool
		wantAsked bool
		wantOpen  bool
	}{
		{"yes", true, true, true, true},
		{"no", false, true, true, false},
		{"at startup", false, false, false, false},
	} {
		t.Run(tc.name, func(t *testing.T) {
			d := newTestDesktop(t)
			doc := oldConfigDocument(t)
			asked := false
			d.ask = func(_, _, _ string) bool { asked = true; return tc.answer }
			d.menuReady.Store(tc.menuReady)

			msg := d.loadProject(doc, false)

			assert.Equal(t, tc.wantAsked, asked)
			if tc.wantOpen {
				assert.Empty(t, msg)
				require.NotNil(t, d.active)
			} else {
				assert.Contains(t, msg, oldConfigName)
				assert.Nil(t, d.active)
			}
		})
	}
}

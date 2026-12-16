//go:build !darwin && !linux

package main

import (
	"errors"
	"io/fs"
	"os"
)

// renameNoReplace renames from to to unless to exists. The check and the
// rename are two steps here, so only the local user could race them.
func renameNoReplace(from, to string) error {
	if _, err := os.Lstat(to); !errors.Is(err, fs.ErrNotExist) {
		return errConfigExists
	}
	return os.Rename(from, to)
}

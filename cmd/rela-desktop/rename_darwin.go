package main

import (
	"errors"

	"golang.org/x/sys/unix"
)

// renameNoReplace renames from to to, and fails with [errConfigExists]
// rather than replace an existing to.
func renameNoReplace(from, to string) error {
	err := unix.RenamexNp(from, to, unix.RENAME_EXCL)
	if errors.Is(err, unix.EEXIST) {
		return errConfigExists
	}
	return err
}

package main

import (
	"errors"

	"golang.org/x/sys/unix"
)

// renameNoReplace renames from to to, and fails with [errConfigExists]
// rather than replace an existing to.
func renameNoReplace(from, to string) error {
	err := unix.Renameat2(unix.AT_FDCWD, from, unix.AT_FDCWD, to, unix.RENAME_NOREPLACE)
	if errors.Is(err, unix.EEXIST) {
		return errConfigExists
	}
	return err
}

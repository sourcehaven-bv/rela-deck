package main

import (
	"errors"

	"golang.org/x/sys/unix"
)

// renameExclusive renames from to to without replacing an existing to.
func renameExclusive(from, to string) error {
	err := unix.RenamexNp(from, to, unix.RENAME_EXCL)
	switch {
	case errors.Is(err, unix.EEXIST):
		return errConfigExists
	case errors.Is(err, unix.EINVAL), errors.Is(err, unix.ENOTSUP), errors.Is(err, unix.EOPNOTSUPP),
		errors.Is(err, unix.ENOSYS):
		return errNoExclusiveRename
	}
	return err
}

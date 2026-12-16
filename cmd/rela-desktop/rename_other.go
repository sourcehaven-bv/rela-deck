//go:build !darwin && !linux

package main

// renameExclusive has no exclusive rename to call on this platform.
func renameExclusive(_, _ string) error { return errNoExclusiveRename }

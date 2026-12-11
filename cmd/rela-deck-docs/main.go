// rela-deck-docs is rela-docs with the web UI and a headless Chrome linked,
// so manuals can use screenshot{} and page{}. The program is
// [reladocs.Main] from rela.
//
// Usage:
//
//	rela-deck-docs build <manual.md> [--out out.md] [--strict] [--project .]
package main

import (
	"context"
	"os"
	"os/signal"
	"syscall"

	"github.com/Sourcehaven-BV/rela-deck/internal/dataentry"
	"github.com/Sourcehaven-BV/rela-deck/internal/docscapture"
	"github.com/Sourcehaven-BV/rela/pkg/reladocs"
)

// Version is set at build time.
var Version = "dev"

// coverage-ignore-func: main function - entry point
func main() {
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	code := reladocs.Main(ctx, os.Args,
		reladocs.WithVersion(Version),
		reladocs.WithUI(dataentry.Builder()),
		reladocs.WithCapturer(docscapture.New),
	)
	stop()
	os.Exit(code)
}

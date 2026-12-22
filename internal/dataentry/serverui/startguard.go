package serverui

import (
	"log/slog"
	"net/http"
	"sync/atomic"

	"github.com/Sourcehaven-BV/rela-deck/internal/dataentry"
	"github.com/Sourcehaven-BV/rela-deck/internal/dataentry/uiconfig"
	"github.com/Sourcehaven-BV/rela/pkg/uihost"
)

// startGuard makes the server refuse to start on a `ui.deck:` setting that
// only the schema can tell is wrong. rela's load-time validator does not get
// the schema, and a [uihost.Builder] cannot return an error, so the refusal
// is a panic that [Run] turns into exit code 1.
//
// Only the first build is checked. A later one replaces a running project,
// and in tenant mode a build serves one tenant's request: a refusal there
// would take down what already runs, so the wrong setting is logged and
// ignored instead.
type startGuard struct {
	started atomic.Bool
}

type startRefusal struct{ err error }

func (g *startGuard) builder(next uihost.Builder) uihost.Builder {
	return func(h uihost.Host) uihost.UI {
		if g.started.CompareAndSwap(false, true) {
			if err := checkSettings(h.State()); err != nil {
				panic(startRefusal{err})
			}
		}
		return next(h)
	}
}

// tenantShell is [dataentry.TenantShell], which rela calls once at the start
// of tenant mode, before any tenant opens.
func (g *startGuard) tenantShell(appYAML []byte) http.Handler {
	g.started.Store(true)
	return dataentry.TenantShell(appYAML)
}

func checkSettings(s uihost.Snapshot) error {
	ui, err := uiconfig.Of(s.Config)
	if err != nil {
		return err
	}
	if len(ui.EntityPages) == 0 {
		return nil
	}
	return ui.CheckEntityTypes(s.Schema().EntityTypes)
}

// Run returns the exit code of server, which runs with [Options], or 1 when
// the settings refuse the start.
func Run(server func() int) (code int) {
	defer func() {
		switch r := recover().(type) {
		case nil:
		case startRefusal:
			slog.Error("refusing to start", "error", r.err)
			code = 1
		default:
			panic(r)
		}
	}()
	return server()
}

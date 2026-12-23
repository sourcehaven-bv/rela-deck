# rela-deck justfile

build_dir := "bin"
# Install the linter with `just install-lint`, which builds it as CI does.
golangci_lint := "GOMEMLIMIT=${GOMEMLIMIT:-1500MiB} golangci-lint run --allow-serial-runners"
go_packages := "$(go list ./... | grep -v /node_modules/)"
# The rela module this repository builds against: the pinned version from the
# module cache, or ../rela when a go.work file uses it (see `just work`).
rela_dir := `go list -m -f '{{.Dir}}' github.com/Sourcehaven-BV/rela 2>/dev/null || true`
rela_version := `go list -m -f '{{.Version}}' github.com/Sourcehaven-BV/rela 2>/dev/null || true`

default: lint test build

# ── Work across rela and rela-deck ──

# Write an ignored go.work that builds against ../rela instead of the pin.
work rela="../rela":
    go work init . {{rela}}
    @echo "go.work uses {{rela}}; delete it to build against the pinned rela again."

# Move the rela pin to the newest develop commit.
bump-rela:
    GOWORK=off go get github.com/Sourcehaven-BV/rela@develop
    GOWORK=off go mod tidy

# ── Build ──

# Build rela-deck, the server with the web UI
build-deck: build-frontend
    @mkdir -p {{build_dir}}
    CGO_ENABLED=0 go build -trimpath -ldflags "-s -w" -o {{build_dir}}/rela-deck ./cmd/rela-deck

# Build rela-deck embedding the E2E (development-mode) frontend
build-deck-e2e: build-frontend-e2e
    @mkdir -p {{build_dir}}
    CGO_ENABLED=0 go build -trimpath -ldflags "-s -w" -o {{build_dir}}/rela-deck ./cmd/rela-deck

# Build the PostgreSQL-backed rela-deck
build-deck-postgres: build-frontend
    @mkdir -p {{build_dir}}
    CGO_ENABLED=0 go build -tags postgres -trimpath -ldflags "-s -w" -o {{build_dir}}/rela-deck-postgres ./cmd/rela-deck

# Build the SQLite-backed rela-deck
build-deck-sqlite: build-frontend
    @mkdir -p {{build_dir}}
    CGO_ENABLED=0 go build -tags sqlite -trimpath -ldflags "-s -w" -o {{build_dir}}/rela-deck-sqlite ./cmd/rela-deck

# Build rela-deck-docs: rela-docs with the web UI and a headless browser
build-docs: build-frontend
    @mkdir -p {{build_dir}}
    CGO_ENABLED=0 go build -trimpath -ldflags "-s -w" -o {{build_dir}}/rela-deck-docs ./cmd/rela-deck-docs

# Build the rela CLI from the pinned rela, so a local deployment has both
build-cli:
    @mkdir -p {{build_dir}}
    CGO_ENABLED=0 go build -trimpath -ldflags "-s -w" -o {{build_dir}}/rela github.com/Sourcehaven-BV/rela/cmd/rela

build-desktop: build-frontend
    @mkdir -p {{build_dir}}
    CGO_ENABLED=1 CGO_LDFLAGS="-framework UniformTypeIdentifiers" go build -tags production,sqlite -trimpath -ldflags "-s -w" -o {{build_dir}}/rela-desktop ./cmd/rela-desktop

build-desktop-debug: build-frontend
    @mkdir -p {{build_dir}}
    CGO_ENABLED=1 CGO_LDFLAGS="-framework UniformTypeIdentifiers" go build -tags sqlite -o {{build_dir}}/rela-desktop ./cmd/rela-desktop

build: build-deck build-docs build-cli

# Build and install the desktop app into /Applications
[macos]
install-desktop: build-desktop
    #!/usr/bin/env bash
    # Assembles the same .app bundle the release workflow builds — binary +
    # .icns + Info.plist, ad-hoc signed — then registers it with Launch
    # Services so .rela bundles open with it. Ad-hoc signing (-s -) matches
    # CI: enough to run locally, but NOT enough for native notifications,
    # which need a real Developer ID.
    set -euo pipefail
    APP="/Applications/Rela Desktop.app"
    if pgrep -f "Rela Desktop.app" >/dev/null 2>&1; then
        echo "Quitting the running Rela Desktop..."
        osascript -e 'quit app "Rela Desktop"' 2>/dev/null || killall rela-desktop 2>/dev/null || true
        sleep 2
    fi
    echo "Installing to $APP..."
    rm -rf "$APP"
    mkdir -p "$APP/Contents/MacOS" "$APP/Contents/Resources"
    cp {{build_dir}}/rela-desktop "$APP/Contents/MacOS/rela-desktop"
    cp build/package/macos/rela-desktop.icns "$APP/Contents/Resources/"
    sed "s/VERSION_PLACEHOLDER/dev/g" build/package/macos/Info.plist > "$APP/Contents/Info.plist"
    codesign --force --deep -s - "$APP"
    /System/Library/Frameworks/CoreServices.framework/Frameworks/LaunchServices.framework/Support/lsregister -f "$APP"
    touch "$APP"
    echo "Installed. Open from /Applications, or: open -a 'Rela Desktop'"

# Build and install the desktop app into LOCALAPPDATA
[windows]
install-desktop: build-frontend
    #!/usr/bin/env bash
    # Windows needs no CGO (Wails v3 defaults CGO_ENABLED=0 there) and has no
    # bundle format, so this does not reuse build-desktop's macOS-only flags.
    set -euo pipefail
    DEST="${LOCALAPPDATA:-$HOME/AppData/Local}/Rela Desktop"
    echo "Installing to $DEST..."
    mkdir -p "$DEST"
    CGO_ENABLED=0 go build -tags production,sqlite -trimpath -ldflags "-s -w" \
        -o "$DEST/rela-desktop.exe" ./cmd/rela-desktop
    echo "Installed to $DEST/rela-desktop.exe"
    echo "File associations need the MSI (build/package/windows/rela-desktop.wxs)."

# Desktop builds target macOS and Windows only
[linux]
install-desktop:
    @echo "Linux is not a desktop target — see .github/workflows/release.yml." && exit 1

# ── Test ──

test:
    go test -race -cover -shuffle=on {{go_packages}}

test-coverage:
    go test -race -shuffle=on -coverprofile=coverage.out -covermode=atomic {{go_packages}}

e2e-install:
    cd e2e && npm install
    cd e2e && npx playwright install chromium

# Run E2E tests (the web UI via rela-deck). RELA_DIR points at the rela
# module, whose example projects the specs use.
e2e: build-deck-e2e
    cd e2e && RELA_DIR="{{rela_dir}}" npm test

e2e-headed: build-deck-e2e
    cd e2e && RELA_DIR="{{rela_dir}}" npm run test:headed

e2e-ui: build-deck-e2e
    cd e2e && RELA_DIR="{{rela_dir}}" npm run test:ui

# Compare the SPA's fake API with rela-deck on the memory store
contract-fake: build-frontend
    @mkdir -p {{build_dir}}
    go build -tags memorybackend -o {{build_dir}}/rela-deck-memory ./cmd/rela-deck
    cd frontend && RELA_CONTRACT_SERVER=../{{build_dir}}/rela-deck-memory npm run contract

# Build the example handbook from rela's ticket-tracker prototype
docs-example: build-docs
    ./bin/rela-deck-docs build "{{rela_dir}}/prototypes/data-entry/manual/tickets-manual.md" \
        --project "{{rela_dir}}/prototypes/data-entry/project" \
        --out .ignored/ticket-tracker-manual.md

# ── Lint ──

lint:
    {{golangci_lint}}
    {{golangci_lint}} --build-tags sqlite
    {{golangci_lint}} --build-tags postgres
    {{golangci_lint}} --build-tags memorybackend

lint-fix:
    {{golangci_lint}} --fix

# Install golangci-lint from tools/lint, as CI does.
install-lint:
    GOWORK=off go install -C tools/lint github.com/golangci/golangci-lint/v2/cmd/golangci-lint

lint-md:
    npx markdownlint-cli2 "**/*.md" "#node_modules" "#**/node_modules"

vet:
    go vet ./...

# No comments in Go function bodies; the baseline may only shrink
# (.agents/rules/code-comments.md). The checker comes from rela.
comment-body:
    go tool commentbody

comment-body-update:
    go tool commentbody -update

# ── Tickets ──

# Validate the tickets project with the rela CLI from the pinned rela
tickets-check: build-cli
    ./bin/rela --project=tickets flow validate
    ./bin/rela --project=tickets test
    ./bin/rela --project=tickets analyze cardinality
    ./bin/rela --project=tickets analyze properties
    ./bin/rela --project=tickets analyze validations

# ── Frontend ──

# Run rela-deck on a writable copy of rela's ticket-tracker prototype (the
# module cache is read-only). Delete .ignored/dev-project to start over.
[no-exit-message]
dev port="8080":
    @test -d .ignored/dev-project || { mkdir -p .ignored && cp -R "{{rela_dir}}/prototypes/data-entry/project" .ignored/dev-project && chmod -R u+w .ignored/dev-project; }
    go run ./cmd/rela-deck -project .ignored/dev-project -port {{port}}

[no-exit-message]
dev-frontend:
    cd frontend && npm run dev

install-frontend:
    cd frontend && npm install

build-frontend: install-frontend
    cd frontend && npm run build

# Development-mode bundle for E2E: DEV-guarded test hooks compile in.
build-frontend-e2e: install-frontend
    cd frontend && npm run build:e2e

typecheck-frontend:
    cd frontend && npm run typecheck

lint-frontend:
    cd frontend && npm run lint && npm run lint:comments

# ── Icons ──

# Source SVG and output directories
logo_svg := "build/package/logo.svg"
icon_tmp := "build/package/.icon-tmp"

# Generate all app icons from logo.svg (requires rsvg-convert, imagemagick, iconutil)
icons: _icon-pngs _icon-icns _icon-ico _icon-linux
    @rm -rf {{icon_tmp}}
    @echo "All icons generated. Review changes with 'git diff' and commit."

# Generate intermediate PNGs at all required sizes
_icon-pngs:
    @mkdir -p {{icon_tmp}}
    @echo "Generating PNGs from {{logo_svg}}..."
    @for size in 16 32 48 64 128 256 512 1024; do \
        rsvg-convert -w $size -h $size -b '#031b75' {{logo_svg}} -o {{icon_tmp}}/icon_${size}.png; \
    done

# Generate the macOS icon art: a rounded-rect ("squircle") on transparent
# margin. macOS draws app icons inside its own grid, so full-bleed art gets
# inset again and reads as a small square inside a larger one. Apple's grid
# puts a rounded-rect at 824/1024 of the canvas, so the art is scaled to ~80%
# and centred, with the remaining ~10% each side left transparent.
#
# Windows and Linux want full-bleed art and keep using the _icon-pngs output.
_icon-macos-pngs: _icon-pngs
    @echo "Generating macOS squircle PNGs..."
    @for size in 16 32 64 128 256 512 1024; do \
        inner=$(( size * 824 / 1024 )); \
        radius=$(( inner * 2237 / 10000 )); \
        magick {{icon_tmp}}/icon_${size}.png -alpha set -resize ${inner}x${inner}! \
            {{icon_tmp}}/art_${size}.png; \
        magick -size ${inner}x${inner} xc:none -fill white \
            -draw "roundrectangle 0,0,$((inner-1)),$((inner-1)),${radius},${radius}" \
            {{icon_tmp}}/mask_${size}.png; \
        magick {{icon_tmp}}/art_${size}.png {{icon_tmp}}/mask_${size}.png \
            -alpha set -compose DstIn -composite \
            -compose Over \
            -background none -gravity center -extent ${size}x${size} \
            {{icon_tmp}}/mac_${size}.png; \
    done

# Generate macOS .icns (requires macOS iconutil)
_icon-icns: _icon-macos-pngs
    @echo "Generating macOS .icns..."
    @mkdir -p {{icon_tmp}}/rela-desktop.iconset
    @cp {{icon_tmp}}/mac_16.png   {{icon_tmp}}/rela-desktop.iconset/icon_16x16.png
    @cp {{icon_tmp}}/mac_32.png   {{icon_tmp}}/rela-desktop.iconset/icon_16x16@2x.png
    @cp {{icon_tmp}}/mac_32.png   {{icon_tmp}}/rela-desktop.iconset/icon_32x32.png
    @cp {{icon_tmp}}/mac_64.png   {{icon_tmp}}/rela-desktop.iconset/icon_32x32@2x.png
    @cp {{icon_tmp}}/mac_128.png  {{icon_tmp}}/rela-desktop.iconset/icon_128x128.png
    @cp {{icon_tmp}}/mac_256.png  {{icon_tmp}}/rela-desktop.iconset/icon_128x128@2x.png
    @cp {{icon_tmp}}/mac_256.png  {{icon_tmp}}/rela-desktop.iconset/icon_256x256.png
    @cp {{icon_tmp}}/mac_512.png  {{icon_tmp}}/rela-desktop.iconset/icon_256x256@2x.png
    @cp {{icon_tmp}}/mac_512.png  {{icon_tmp}}/rela-desktop.iconset/icon_512x512.png
    @cp {{icon_tmp}}/mac_1024.png {{icon_tmp}}/rela-desktop.iconset/icon_512x512@2x.png
    @iconutil -c icns {{icon_tmp}}/rela-desktop.iconset -o build/package/macos/rela-desktop.icns

# Generate Windows .ico (requires imagemagick)
_icon-ico: _icon-pngs
    @echo "Generating Windows .ico..."
    @magick {{icon_tmp}}/icon_16.png {{icon_tmp}}/icon_32.png {{icon_tmp}}/icon_48.png \
            {{icon_tmp}}/icon_64.png {{icon_tmp}}/icon_128.png {{icon_tmp}}/icon_256.png \
            build/package/windows/rela-desktop.ico

# Generate Linux PNGs
_icon-linux: _icon-pngs
    @echo "Generating Linux PNGs..."
    @cp {{icon_tmp}}/icon_256.png build/package/linux/rela-desktop.png
    @cp {{icon_tmp}}/icon_512.png build/package/linux/rela-desktop-512.png


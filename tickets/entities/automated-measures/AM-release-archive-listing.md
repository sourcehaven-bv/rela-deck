---
id: AM-release-archive-listing
type: automated-measure
title: 'Release step: archives contain the rela CLI'
description: Reads the whole archive list before it searches, so a complete archive always passes and one without the rela CLI fails.
kind: ci
location: .github/workflows/release.yml, step Verify archives bundle the rela CLI
status: active
---

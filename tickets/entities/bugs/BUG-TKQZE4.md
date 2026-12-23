---
id: BUG-TKQZE4
type: bug
title: Release stops because a complete archive is reported as incomplete
description: The release job of v26.12.1 stopped at 'Verify archives bundle the rela CLI'. The archives were complete. The jobs for the desktop apps and the SBOM did not run.
priority: medium
effort: xs
why1: The step reported rela as missing from the archive, although it was there.
why2: grep -q stopped at the match, tar then failed on the closed pipe, and pipefail turned that into a failed check.
why3: It depends on timing. The release of v26.12.0 had the same step and passed.
why4: Workflow steps run only during a release, so a fault that depends on timing shows only there.
why5: No rule or lint warns about grep -q at the end of a pipe under pipefail, although rela's CI already avoids it in one place.
prevention: The step reads the whole list before it searches. A comment in the step gives the reason.
status: done
---

The CI log of the failed run shows `tar: stdout: write error` just before the
message. v26.12.1 keeps its complete archives, but has no desktop apps and no
SBOM. The next release replaces it.

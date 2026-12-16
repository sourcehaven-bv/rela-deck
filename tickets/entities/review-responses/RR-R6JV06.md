---
id: RR-R6JV06
type: review-response
title: Dialog runs after the current project is released
finding: The new dialog runs after releaseLoadedProject; saying no leaves no project open.
severity: minor
reason: Only the refused open tells this case apart; checking first needs a new rela API. An old document can never be the open project. The doc comment now says so.
status: deferred
---

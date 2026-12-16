---
id: RR-YXZ9A5
type: review-response
title: Callers treat a new status string as an error
finding: Most LoadProject callers read any non-empty result as a failure, so a "needs_rename" status would remove recent entries and show error dialogs.
severity: significant
resolution: The design asks in a native dialog inside loadProject and returns no new status.
status: addressed
---

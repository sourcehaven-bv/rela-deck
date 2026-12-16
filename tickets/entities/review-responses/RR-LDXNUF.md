---
id: RR-LDXNUF
type: review-response
title: Rename error and needs-setup branches untested
finding: The rerr branch and a reopen into needs_setup have no test.
severity: minor
reason: A project open elsewhere is refused by the lock before its config is read, so the rename error cannot be reached that way; the reopen uses the normal path, which other tests cover.
status: wont-fix
---

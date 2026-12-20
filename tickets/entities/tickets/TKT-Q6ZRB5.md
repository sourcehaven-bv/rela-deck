---
id: TKT-Q6ZRB5
type: ticket
title: Label the reserved IdP webhook principal
kind: chore
priority: low
effort: xs
completed: "2026-12-20"
status: done
description: rela#604 renamed the IdP webhook principal to system:webhook:idp:<event>; the actor label must show it as Identity provider (event).
---

## Description

rela#604 moved the IdP webhook principal to `system:webhook:idp:<event>`.
`actorLabel` only knew `webhook:<event>`, so new records showed as "Webhook
idp:<event>". Map both names to "Identity provider (event)".

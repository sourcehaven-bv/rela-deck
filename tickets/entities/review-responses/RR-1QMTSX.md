---
id: RR-1QMTSX
type: review-response
title: Closing the palette during a save would lose a refusal and the text
finding: The palette content unmounts when it closes. State kept in it is gone when the create is refused later.
severity: significant
resolution: The host component owns the create. A refusal opens the form with the text even after the palette closed.
status: addressed
---

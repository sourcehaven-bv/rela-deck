---
id: RR-P9DJYV
type: review-response
title: Leaving /quick during a save lost the text
finding: The view that owns the create unmounted on navigation, so a refused create had no form to open.
severity: significant
resolution: A route leave guard waits for the save and stays when the form opens. It also asks before it discards a changed form. View tests cover it.
status: addressed
---

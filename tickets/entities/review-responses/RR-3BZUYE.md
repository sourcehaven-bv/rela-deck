---
id: RR-3BZUYE
type: review-response
title: Page can raise the dialog; wait can hang
finding: A page call to LoadProject can raise the dialog, and a dialog that never answers blocks the load after the project was released.
severity: minor
resolution: 'The dialog now runs before the open project is released. Raising the dialog from the page is accepted: the rename still needs the user''s click, and Cancel is the default.'
status: addressed
---

---
id: RR-DVSRK5
type: review-response
title: 'Design: filtering SectionEditForm fields changes autosave'
finding: useSectionAutoSave watches opts.fields(); a filtered list stops merging server values for hidden fields and defeats the memo.
severity: significant
resolution: 'SectionEditForm gets the full list plus a hiddenProperties prop that filters only the rendered rows. Unit test: a hidden field set from elsewhere appears with the new value.'
status: addressed
---

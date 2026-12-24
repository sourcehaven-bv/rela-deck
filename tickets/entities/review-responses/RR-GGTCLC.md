---
id: RR-GGTCLC
type: review-response
title: Late results can move the highlight before Enter
finding: Search results and offered actions arrive after the first paint. A highlight kept as an index would then point at another entry, and Enter could run an action.
severity: significant
resolution: The highlight follows the entry key. New search results reset it only when it was on a search result.
status: addressed
---

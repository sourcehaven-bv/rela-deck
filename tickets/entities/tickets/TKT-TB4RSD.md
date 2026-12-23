---
id: TKT-TB4RSD
type: ticket
title: Plain search, filter and sort toolbar with one Filter button
kind: enhancement
priority: medium
effort: s
started: "2026-12-23"
completed: "2026-12-23"
status: done
---

## Description

The toolbar above a view mixed a bordered search box, a sort button and two
filter buttons. It now shows three plain items in a fixed order: Search, Filter
and Sort. Each item is an icon and a word, without a border.

A list with configured filter controls had a "Filters" button and a "+ Filter"
button. These are now one Filter button. It opens the configured controls, with
"Filter on another property" below them. A list without controls opens the
property picker directly.

The `/` key opened the search page instead of the search box of the view,
because the global handler looked for the box in the wrong element.

## Acceptance criteria

1. Lists, boards, timelines and calendars show Search, Filter and Sort in that
   order, as far as the view has them. The search page uses the same Filter
   button.
2. Search opens in place on click or focus and stays open while it has text. It
   remains a labelled search input.
3. The `F` key opens the Filter button, and the `/` key opens the view's search.
4. The Filter button shows the number of active filters. Filter and Sort use the
   accent colour while they are active.
5. Changing a configured control keeps the filters on other properties.
6. The items fit on one row at a width of 375 pixels, also with search open.

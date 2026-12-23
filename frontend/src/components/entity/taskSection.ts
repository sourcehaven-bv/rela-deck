// A table section shown as a list of tasks (`task_sections` in `ui.deck`):
// which column plays which part, and what each row says.

import type { ViewRow, ViewSection } from '@/api/views'
import { useSchemaStore, useUIStore } from '@/stores'
import type { TaskSectionConfig } from '@/types/deck'
import { compareDays, eventDay, todayIn } from '@/utils/calendarGrid'
import { formatShortDate } from '@/utils/format'

/** The setting with the position of each column; -1 for a part not shown. */
export interface TaskSectionLayout {
  config: TaskSectionConfig
  title: number
  status: number
  date: number
  person: number
}

export interface TaskRow {
  row: ViewRow
  state: 'done' | 'open' | 'unknown'
  /** The label of the status; empty when the row has none. */
  status: string
  date: string
  person: string
  late: boolean
}

/**
 * The layout for `section`, or undefined when it stays a table: it has no
 * setting, it is grouped, or its columns do not fit. The server checks the
 * columns of one view of the type, and a type can have more views.
 */
export function taskSectionLayout(
  section: ViewSection,
  config: TaskSectionConfig | undefined
): TaskSectionLayout | undefined {
  if (!config || section.display !== 'table' || section.isGrouped) return undefined
  const columns = section.columns ?? []
  if (columns.some((c) => c.render === 'input')) return undefined
  const property = (name?: string) => (name ? columns.findIndex((c) => c.property === name) : -1)
  const status = property(config.status)
  const date = property(config.date)
  const person = config.person ? columns.findIndex((c) => c.relation === config.person) : -1
  const title = columns.findIndex((_, i) => i !== status && i !== date && i !== person)
  if (title < 0 || status < 0) return undefined
  if ((config.date && date < 0) || (config.person && person < 0)) return undefined
  return { config, title, status, date, person }
}

/**
 * What one row says. A done task is never late, a task due today is not late,
 * and a row without a status value is neither done nor late, because the
 * reader may not be allowed to see the status.
 */
export function taskRow(row: ViewRow, layout: TaskSectionLayout, now = new Date()): TaskRow {
  const schema = useSchemaStore()
  const tz = useUIStore().effectiveTimezone
  const values = (index: number) => (row.cells[index]?.values ?? []).filter((v) => v.trim())
  const { config } = layout
  const status = values(layout.status)
  const done = status.some((v) => config.done.includes(v))
  const state = done ? 'done' : status.length ? 'open' : 'unknown'
  const [due] = values(layout.date)
  const short = due ? formatShortDate(due, tz, now) : null
  const day = eventDay(due, /^\d{4}-\d{2}-\d{2}$/.test(due ?? '') ? 'date' : 'datetime', tz)
  const passed = !!day && compareDays(day, todayIn(tz, now)) < 0
  return {
    row,
    state,
    status: status
      .map((v) => schema.getEnumLabel(v, config.status, row.entityType) ?? v)
      .join(', '),
    date: short ?? due ?? '',
    person: values(layout.person).join(', '),
    late: state === 'open' && passed,
  }
}

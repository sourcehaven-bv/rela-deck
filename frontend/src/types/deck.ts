/**
 * The display settings of app.yaml `ui.deck:`, served as `deck` on
 * `/_config` (Go: deckWire). The server checked them, so an id here names a
 * configured board, entity type, form, dashboard or list. All of it is presentation; no
 * setting grants or withholds access.
 */
export interface DeckSettings {
  /** By kanban id. */
  boards?: Record<string, { hide_card_ids?: boolean; add_label?: string }>
  /** By list id. */
  lists?: Record<string, { listed_groups_only?: boolean; add_label?: string }>
  /** Multiplies every text size; see fontScale.ts. */
  font_scale?: number
  /** By entity type. */
  entity_pages?: Record<string, EntityPageSettings>
  /** `#rrggbb` per status dot color; read by RlStatusDot, in light mode only. */
  dot_colors?: Partial<Record<DotColorName, string>>
  /** By form id. */
  forms?: Record<string, FormSettings>
  checklists?: ChecklistConfig[]
}

/** `ui.deck.entity_pages.<entity type>`. */
export interface EntityPageSettings {
  compact_header?: boolean
  comments_open?: boolean
  /** By the `source` of a table section of the page. */
  task_sections?: Record<string, TaskSectionConfig>
}

/**
 * A table section shown as a list of tasks. `status` and `date` are property
 * columns of the section and `person` is a relation column; `done` holds the
 * values of `status` that mean the task is done.
 */
export interface TaskSectionConfig {
  status: string
  done: string[]
  date?: string
  person?: string
  add_label?: string
}

/** `ui.deck.forms.<form id>`. */
export interface FormSettings {
  template_label?: string
  /** False hides the template selector; the default template still applies. */
  template_select?: boolean
  /** False hides "Create & add another". */
  add_another?: boolean
  /** Incoming form relation to the incoming relation of the parent it copies. */
  relation_from_parent?: Record<string, string>
}

export type DotColorName = 'grey' | 'red' | 'orange' | 'green' | 'blue' | 'purple'

/**
 * A dashboard's table card shown as a checklist. `dashboard` is absent for
 * the default dashboard. Ticking a row writes `done` to `property`; `date`
 * is the card column shown at the right.
 */
export interface ChecklistConfig {
  dashboard?: string
  list: string
  property: string
  done: string
  date?: string
}

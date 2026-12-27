/**
 * The display settings of app.yaml `ui.deck:`, served as `deck` on
 * `/_config` (Go: deckWire). The server checked them, so an id here names a
 * configured board, entity type, form, dashboard or list. All of it is presentation; no
 * setting grants or withholds access.
 */
export interface DeckSettings {
  /** By kanban id. */
  boards?: Record<string, BoardSettings>
  /** By list id. */
  lists?: Record<
    string,
    {
      listed_groups_only?: boolean
      add_label?: string
      hide_checkboxes?: boolean
      plain_links?: boolean
    }
  >
  /** Multiplies every text size; see fontScale.ts. */
  font_scale?: number
  /** By entity type. */
  entity_pages?: Record<string, EntityPageSettings>
  /** Leaves the change list off every entity page. */
  hide_changes?: boolean
  /** By entity type. `marker` is the enum property that marks an entity; see useMarker. */
  types?: Record<string, { marker: string }>
  /** `#rrggbb` per status dot color; read by RlStatusDot, in light mode only. */
  dot_colors?: Partial<Record<DotColorName, string>>
  /** By form id. */
  forms?: Record<string, FormSettings>
  checklists?: ChecklistConfig[]
}

export interface BoardSettings {
  hide_card_ids?: boolean
  add_label?: string
  /**
   * Lays the card out as labeled rows with a footer; see BoardCardLayout. The
   * names are those of `cardFieldName`, each of exactly one card field.
   */
  card_footer?: string[]
  /** The file property with the photo of the footer's person. */
  card_avatar?: string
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
  /** The add control offers only the entity type of the page. */
  add_own_type?: boolean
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

/** `ui.deck.entity_pages.<entity type>`. */
export interface EntityPageSettings {
  compact_header?: boolean
  comments_open?: boolean
  /** New comments go on the body only. */
  body_comments_only?: boolean
  /** Every field on its own line, label left and value right. */
  single_column?: boolean
  /** The body's heading drawn as a label. */
  subtle_body_heading?: boolean
  /** One bar of icons in place of the navigation bar and the header buttons. */
  icon_bar?: boolean
  /** By the `source` of a table section of the page. */
  task_sections?: Record<string, TaskSectionConfig>
  parent_line?: ParentLineConfig
}

/** The section with this `source` as a line of links above the title. */
export interface ParentLineConfig {
  source: string
  /** The incoming relation behind the section; set, the page offers to unlink. */
  relation?: string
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

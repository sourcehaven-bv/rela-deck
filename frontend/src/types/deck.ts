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
  /** Leaves the change list off every entity page. */
  hide_changes?: boolean
  /** `#rrggbb` per status dot color; read by RlStatusDot, in light mode only. */
  dot_colors?: Partial<Record<DotColorName, string>>
  /** By form id. */
  forms?: Record<string, { template_label?: string }>
  checklists?: ChecklistConfig[]
}

interface EntityPageSettings {
  compact_header?: boolean
  comments_open?: boolean
  /** Every field on its own line, label left and value right. */
  single_column?: boolean
  /** The body's heading drawn as a label. */
  subtle_body_heading?: boolean
  /** One bar of icons in place of the navigation bar and the header buttons. */
  icon_bar?: boolean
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

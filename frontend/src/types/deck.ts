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

export interface EditorRelation {
  relation: string
  target: string
  label: string
  section: string
  face: string
  available?: string
}
export interface Release {
  form?: string
  rules?: Record<string, import('@/utils/fieldRules').FieldRule>
  notices?: Array<{ section: string; when: string; text: string }>
  editor_relations?: EditorRelation[]
  page: string
  editor?: string
  versions: VersionBinding
  review?: ReviewBinding
  publications?: Record<string, PublicationBinding>
}

export interface VersionBinding {
  tab?: string
  review_world?: string
  atomic?: boolean
  dependencies?: string
  draft: string
  review: string
  approved: string
  number: string
  snapshot: string
  approve: string
  approve_without_review?: string
}

export interface ReviewBinding {
  status_type?: string
  status_prefix?: string
  record_type?: string
  reference?: string
  tab: string
  requests: string
  recipients: string
  relation: string
  prefix: string
  record: string
  number: string
  recipient: string
  name: string
  subject: string
  state: string
  deadline: string
  message: string
  display: string
  invitable: string
  initial: string
  steps: ReviewStep[]
  decisions: Decision[]
}

export interface ReviewStep {
  when: string
  label: string
}

export interface Decision {
  value: string
  label: string
  status: string
  comment?: boolean
  positive?: boolean
}

export interface PublicationBinding {
  impact_world?: string
  receipt?: string
  delivery?: string
  projection?: boolean
  inbox?: string
  entity: string
  relation: string
  prefix: string
  world: string
  selection: string
  published: string
  state: string
  online: string
  record: string
  number: string
  payload: string
  publish: string
  withdraw: string
  title: string
  fields: PublicationField[]
  relations?: PublicationRelation[]
}

export type RelationMode = 'live' | 'tracked' | 'snapshot'
export interface PublicationRelation {
  inverse?: string
  on_unavailable?: string
  relation: string
  label: string
  target: string
  face: string
  world: string
  available?: string
  mode?: RelationMode
  fields: RelatedField[]
}

export interface RelatedField extends PublicationField {
  label: string
  mode?: RelationMode
  requires_review?: boolean
}

export interface PublicationField {
  property: string
  required?: boolean
  default?: boolean
}

/** `ui.deck.entity_pages.<entity type>`. */
export interface EntityPageSettings {
  release?: Release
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

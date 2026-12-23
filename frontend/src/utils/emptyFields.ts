import type { ViewSection, ViewSectionField } from '@/api/views'
import type { FieldAffordance, PropertyDef } from '@/types'
import { isFieldWritable } from '@/utils/affordances'

/** The `hide` value a section carries when it hides empty fields. */
export const HIDE_EMPTY_FIELDS = 'empty_fields'

/** Whether the server asked this section to hide its empty fields. */
export function sectionHidesEmptyFields(section: Pick<ViewSection, 'hide'>): boolean {
  return section.hide?.includes(HIDE_EMPTY_FIELDS) ?? false
}

/** The key of a relation field. The two directions of a relation are two fields. */
export function relationFieldKey(relation: string, direction?: 'incoming' | 'outgoing'): string {
  return direction === 'incoming' ? `relation:${relation}:incoming` : `relation:${relation}`
}

/**
 * The key a field is shown and hidden by: `relationFieldKey` for a relation
 * field, else the property name. The same key SectionEditForm rows carry.
 */
export function fieldKey(field: ViewSectionField): string | undefined {
  if (field.relation) return relationFieldKey(field.relation, field.direction)
  return field.property
}

function isBlank(value: unknown): boolean {
  return value === null || value === undefined || (typeof value === 'string' && value.trim() === '')
}

/** No value, blank text, an empty list or a list of blanks. `false` and `0` are values. */
export function isEmptyFieldValue(value: unknown): boolean {
  if (Array.isArray(value)) return value.every(isBlank)
  return isBlank(value)
}

/** What the page knows about the entry when it decides a field is empty. */
export interface EmptyFieldContext {
  entityType: string
  properties?: Record<string, unknown>
  redacted?: string[]
  attachments?: Record<string, unknown[]>
  fieldVerdicts?: Record<string, FieldAffordance>
  hasComments: (property: string) => boolean
  /** Whether a write can name this relation from its target's side. */
  canWriteIncoming: (relation: string) => boolean
  getPropertyDef: (entityType: string, property: string) => PropertyDef | undefined
}

function isFillableIncoming(
  field: ViewSectionField,
  relation: string,
  ctx: EmptyFieldContext
): boolean {
  return (
    field.direction === 'incoming' &&
    field.render === 'input' &&
    field.creatable === true &&
    ctx.canWriteIncoming(relation)
  )
}

/**
 * Whether a properties-section field shows nothing worth a row.
 *
 * A field `visible:` redacts counts as empty: the page shows it as "Empty"
 * anyway, and the decision reads only `_redacted`, never the hidden value.
 * A field stays when it is locked by git-crypt, has comments, or is required
 * and editable in place. So does an incoming relation the reader can fill.
 */
export function isFieldEmpty(field: ViewSectionField, ctx: EmptyFieldContext): boolean {
  if (field.relation) {
    return (field.targets ?? []).length === 0 && !isFillableIncoming(field, field.relation, ctx)
  }
  const property = field.property
  if (!property || field.inaccessible) return false
  if (ctx.hasComments(property)) return false
  if (
    field.render === 'input' &&
    ctx.getPropertyDef(ctx.entityType, property)?.required &&
    isFieldWritable(ctx.fieldVerdicts?.[property])
  ) {
    return false
  }
  if (ctx.redacted?.includes(property)) return true
  if ((ctx.attachments?.[property]?.length ?? 0) > 0) return false
  const props = ctx.properties
  const value = props && property in props ? props[property] : field.values
  return isEmptyFieldValue(value)
}

/**
 * The keys of a section's fields that are empty and not kept on screen.
 * `kept` holds the fields the page has shown with a value on this entity.
 */
export function emptyFieldKeys(
  fields: ViewSectionField[] | undefined,
  ctx: EmptyFieldContext,
  kept: ReadonlySet<string>
): Set<string> {
  const out = new Set<string>()
  for (const field of fields ?? []) {
    const key = fieldKey(field)
    if (key && !kept.has(key) && isFieldEmpty(field, ctx)) out.add(key)
  }
  return out
}

/**
 * The keys of a section's fields that have a value now. An empty relation the
 * reader can fill is not one: it stays only as long as that right does.
 */
export function filledFieldKeys(
  fields: ViewSectionField[] | undefined,
  ctx: EmptyFieldContext
): string[] {
  const out: string[] = []
  for (const field of fields ?? []) {
    const key = fieldKey(field)
    if (field.relation && !field.targets?.length) continue
    if (key && !isFieldEmpty(field, ctx)) out.push(key)
  }
  return out
}

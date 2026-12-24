import type { EntityType, FormConfig, FormFieldOrRelation, PropertyDef } from '@/types'
import { parse } from './conditions'

/** One form entry, with the conditions of its step and its own. */
interface CaptureField {
  field: FormFieldOrRelation
  conditions: string[]
}

/** Every property and relation entry of a create form, over all its steps. */
export function captureFields(form: FormConfig): CaptureField[] {
  const parts = form.steps?.length ? form.steps : [{ ...form, visible_when: undefined }]
  return parts.flatMap((part) => {
    const entries = [...(part.fields ?? []), ...(part.relations ?? [])] as FormFieldOrRelation[]
    return entries.map((field) => ({
      field,
      conditions: [part.visible_when, field.visible_when].filter((c): c is string => !!c),
    }))
  })
}

/** Whether a create form has a relation the server holds a default for. */
export function hasRelationDefaults(form: FormConfig | undefined): boolean {
  return !!form && captureFields(form).some(({ field }) => !!field.relation && !!field.has_default)
}

function takesText(def: PropertyDef | undefined): boolean {
  return def?.type === 'string' && !def.list && !def.values?.length
}

/**
 * The property typed text goes in: the type's title property, else the first
 * plain text field of the form. Undefined when the form has neither.
 */
export function captureTextProperty(type: EntityType, form: FormConfig): string | undefined {
  if (type.primary && takesText(type.properties[type.primary])) return type.primary
  return captureFields(form).find(
    ({ field, conditions }) =>
      !!field.property &&
      !field.hidden &&
      !field.readonly &&
      conditions.length === 0 &&
      takesText(type.properties[field.property])
  )?.field.property
}

/** A condition that does not parse is false, as in the form itself. */
function holds(condition: string, properties: Record<string, unknown>): boolean {
  try {
    return parse(condition).eval({ form: properties, entity: {}, current_user: {} })
  } catch {
    return false
  }
}

function isEmpty(value: unknown): boolean {
  return (
    value === undefined ||
    value === null ||
    value === '' ||
    (Array.isArray(value) && value.length === 0)
  )
}

/**
 * Whether the form would refuse or ask for more than `properties` and
 * `relations` hold: a field it shows and requires has no value. A default from
 * the schema counts as a value, since the server fills it in.
 */
export function missesRequiredField(
  form: FormConfig,
  type: EntityType,
  properties: Record<string, unknown>,
  relations: Record<string, unknown[]>
): boolean {
  const values: Record<string, unknown> = {}
  for (const [name, def] of Object.entries(type.properties)) {
    if (def.default !== undefined) values[name] = def.default
  }
  Object.assign(values, properties)
  return captureFields(form).some(({ field, conditions }) => {
    if (field.hidden || !conditions.every((c) => holds(c, values))) return false
    const required =
      !!field.required ||
      (!!field.property && !!type.properties[field.property]?.required) ||
      (!!field.required_when && holds(field.required_when, values))
    if (!required) return false
    return isEmpty(field.property ? values[field.property] : relations[field.relation ?? ''])
  })
}

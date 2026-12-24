import type { AssignValues } from '@/api/assign'
import type { EntityType, FormConfig, FormFieldOrRelation, PropertyDef, Template } from '@/types'
import { assignRelations, type PeersByRelation } from './assignRelations'
import { parse } from './conditions'
import { USER_TOKEN, resolveUserToken } from './userToken'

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
  return isUnset(value) || (Array.isArray(value) && value.length === 0)
}

function isUnset(value: unknown): boolean {
  return value === undefined || value === null || value === ''
}

/** What the server and the config say about a new item, besides its text. */
export interface CaptureSources {
  form: FormConfig
  type: EntityType
  /** As `/_templates` lists them: the form applies the first. */
  templates: Template[]
  /** The resolved `assign:` of the target's list. */
  list?: AssignValues
  /** The relations that `assign:` names, resolved or not. */
  listRelations: string[]
  /** The resolved relation defaults of the form. */
  defaults: PeersByRelation
  /** The principal id, for a `$user` property default. */
  user?: string
}

/** The body of a create, and the relations whose default gave no entity. */
export interface CapturePlan {
  properties: Record<string, unknown>
  content?: string
  relations: PeersByRelation
  unfilled: string[]
}

/**
 * What the untouched create form would save with `text` in `textProperty`.
 * Undefined when that is not certain or not complete, so only the form can
 * save it. Values rank as in the form: schema, form default, template, list,
 * text. The server applies schema defaults and the default template itself, so
 * the plan leaves those out.
 */
export function planCapture(
  sources: CaptureSources,
  textProperty: string,
  text: string
): CapturePlan | undefined {
  const { form, type, list, defaults } = sources
  const template: Template | undefined = sources.templates[0]
  const entries = captureFields(form)
  const fromForm = formDefaults(entries, sources.user)
  const typed = { ...list?.properties, [textProperty]: text }
  const values = { ...schemaDefaults(type), ...fromForm, ...template?.properties, ...typed }
  const visible = entries.filter(({ conditions }) => conditions.every((c) => holds(c, values)))
  const shows = (key: string, of: 'property' | 'relation') =>
    !entries.some(({ field }) => field[of] === key) ||
    visible.some(({ field }) => field[of] === key)

  if (!shows(textProperty, 'property')) return undefined
  if (visible.some(({ field }) => isUnresolvedUser(field, values))) return undefined
  if (template?.relations.some(({ relation }) => rendersRelation(visible, relation)))
    return undefined

  const byServer = new Set(template?.name === '' ? Object.keys(template.properties) : [])
  const fromTemplate = template?.name === '' ? {} : template?.properties
  const typedKeys = new Set(Object.keys(typed))
  const properties: Record<string, unknown> = {}
  for (const key of Object.keys({ ...fromForm, ...fromTemplate, ...typed })) {
    if (!shows(key, 'property') || (byServer.has(key) && !typedKeys.has(key))) continue
    if (!isUnset(values[key])) properties[key] = values[key]
    else if (byServer.has(key) || type.properties[key]?.default !== undefined) return undefined
  }

  const relations = Object.fromEntries(
    Object.entries({ ...defaults, ...assignRelations(list) }).filter(([r]) => shows(r, 'relation'))
  )
  if (missesRequiredField(visible, type, values, relations)) return undefined
  const expected = [
    ...visible.flatMap(({ field }) => (field.has_default && field.relation) || []),
    ...sources.listRelations.filter((r) => shows(r, 'relation')),
  ]
  return {
    properties,
    content: (template?.name !== '' && template?.content) || undefined,
    relations,
    unfilled: [...new Set(expected)].filter((relation) => !relations[relation]),
  }
}

function schemaDefaults(type: EntityType): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(type.properties).flatMap(([name, def]) =>
      def.default === undefined ? [] : [[name, def.default]]
    )
  )
}

function formDefaults(entries: CaptureField[], user: string | undefined): Record<string, unknown> {
  const out: Record<string, unknown> = {}
  for (const { field } of entries) {
    const value = resolveUserToken(field.default, user)
    if (field.property && value !== undefined) out[field.property] = value
  }
  return out
}

function isUnresolvedUser(field: FormFieldOrRelation, values: Record<string, unknown>): boolean {
  return !!field.property && field.default === USER_TOKEN && isUnset(values[field.property])
}

/** Whether the form saves the edges a template gives `relation`. */
function rendersRelation(visible: CaptureField[], relation: string): boolean {
  return visible.some(({ field }) => field.relation === relation && field.direction !== 'incoming')
}

/** Whether a field the form shows and requires has no value. */
function missesRequiredField(
  visible: CaptureField[],
  type: EntityType,
  values: Record<string, unknown>,
  relations: PeersByRelation
): boolean {
  return visible.some(({ field }) => {
    const required =
      !!field.required ||
      (!!field.property && !!type.properties[field.property]?.required) ||
      (!!field.required_when && holds(field.required_when, values))
    if (field.hidden || !required) return false
    return isEmpty(field.property ? values[field.property] : relations[field.relation ?? ''])
  })
}

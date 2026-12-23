import { ApiError, getErrorMessage } from '@/api/errors'
import { t } from '@/i18n'
import type { FormFieldOrRelation, RelationType } from '@/types'

/** The relation a problem's pointer names, as the request sent it. */
function relationOfPointer(pointer: string | undefined): string | undefined {
  const key = /^\/relations\/([^/]+)/.exec(pointer ?? '')?.[1]
  return key?.replace(/~1/g, '/').replace(/~0/g, '~')
}

/**
 * The label a form shows for a relation. `key` is the relation's name, or the
 * id of its inverse for an edge that ends at the form's entity.
 */
export function relationLabel(
  key: string,
  fields: readonly FormFieldOrRelation[],
  types: ReadonlyMap<string, RelationType>
): string | undefined {
  const inverseOf = [...types].find(([, type]) => type.inverse?.id === key)?.[0]
  const incoming = !types.has(key) && inverseOf !== undefined
  const name = incoming ? inverseOf : key
  const field = fields.find((f) => f.relation === name && (f.direction === 'incoming') === incoming)
  const type = types.get(name)
  return field?.label || (incoming ? type?.inverse?.label : type?.label) || undefined
}

/**
 * The message for a refused save of a form. A form can hold several relations,
 * so a full one is named by its label. Without a label the server's own text
 * stays, because that names the relation too.
 */
export function formErrorMessage(
  err: unknown,
  fallback: string,
  labelOf: (key: string) => string | undefined
): string {
  if (!(err instanceof ApiError) || err.code !== 'cardinality_exceeded') {
    return getErrorMessage(err, fallback)
  }
  const key = relationOfPointer(err.problem?.detail)
  const relation = key === undefined ? undefined : labelOf(key)
  return relation ? t('errors.cardinalityExceededFor', { relation }) : err.message
}

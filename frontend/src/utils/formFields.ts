import type { FormConfig, FormFieldOrRelation } from '@/types'
import { relationFieldKey } from './emptyFields'

/**
 * Whether `form` always shows every field in `keys`, which are spelled as in
 * utils/emptyFields `fieldKey`. A field that is hidden, or that a condition on
 * it or on its step can hide, does not count. A relation counts only in its own
 * direction.
 */
export function formShowsFields(form: FormConfig, keys: ReadonlySet<string>): boolean {
  const steps = (form.steps ?? []).filter((step) => !step.visible_when)
  const entries = [form, ...steps].flatMap((part) => [
    ...((part.fields ?? []) as ConditionalEntry[]),
    ...((part.relations ?? []) as ConditionalEntry[]),
  ])
  const shown = new Set<string>()
  for (const entry of entries) {
    if (entry.hidden || entry.visible_when) continue
    if (entry.property) shown.add(entry.property)
    if (entry.relation) shown.add(relationFieldKey(entry.relation, entry.direction))
  }
  return [...keys].every((key) => shown.has(key))
}

type ConditionalEntry = FormFieldOrRelation & { visible_when?: string }

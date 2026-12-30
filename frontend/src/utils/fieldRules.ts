import type { FormConfig } from '@/types'
import { captureFields } from './captureForm'
import { parse } from './conditions'

export interface FieldRule {
  position?: number
  suggestions?: { when: string; value: string }[]
  default_checked?: boolean
  default_from?: string
  visible_when?: string
  required_when?: string
  selected?: { property: string; value: string }
  cells?: Record<string, FieldRule>
}
export function formRules(extra: Record<string, FieldRule> = {}, form?: FormConfig) {
  const rules = { ...extra }
  if (!form) return rules
  for (const { field, conditions } of captureFields(form)) {
    const key = field.property || field.relation
    if (!key) continue
    const required = field.required ? 'true' : field.required_when
    if (!conditions.length && !required) continue
    rules[key] = {
      ...rules[key],
      ...(conditions.length
        ? { visible_when: conditions.map((c) => '(' + c + ')').join(' and ') }
        : {}),
      ...(required ? { required_when: required } : {}),
    }
  }
  return rules
}
type Values = Record<string, unknown>
export function withDefaults(
  rules: Record<string, FieldRule>,
  values: Values,
  relations: Values = {}
) {
  const result = { ...values }
  for (const [key, rule] of Object.entries(rules)) {
    if (result[key] != null) continue
    if (rule.default_checked) result[key] = true
    if (!rule.default_from) continue
    const source = values[rule.default_from] ?? relations[rule.default_from]
    if (Array.isArray(source) && source.length) result[key] = true
  }
  return result
}
export function matches(expr: string, form: Values) {
  const entity = expr.includes('entity.')
    ? Object.fromEntries(Object.entries(form).map(([k, v]) => [k, Array.isArray(v) ? v.length : 0]))
    : undefined
  try {
    return parse(expr).eval({ form, entity })
  } catch {
    return false
  }
}
export function suggestion(rule: FieldRule | undefined, row: Values) {
  return rule?.suggestions?.find((option) => matches(option.when, row))?.value
}
export function shown(rule: FieldRule | undefined, form: Values) {
  if (rule?.visible_when && !matches(rule.visible_when, form)) return false
  if (!rule?.selected) return true
  const values = form[rule.selected.property]
  return Array.isArray(values) && values.includes(rule.selected.value)
}
export function mandatory(rule: FieldRule | undefined, form: Values) {
  return !!rule?.required_when && shown(rule, form) && matches(rule.required_when, form)
}
export function missing(rule: FieldRule | undefined, form: Values, value: unknown): boolean {
  if (!rule || !shown(rule, form)) return false
  if (
    mandatory(rule, form) &&
    (value == null ||
      (typeof value === 'string' && !value.trim()) ||
      (Array.isArray(value) && value.length === 0))
  )
    return true
  if (!rule.cells || !Array.isArray(value)) return false
  const cells = Object.entries(rule.cells)
  return value.some((row) => row && cells.some(([k, cell]) => missing(cell, row, row[k])))
}
export function applicableValue(rule: FieldRule | undefined, form: Values, key: string) {
  if (!shown(rule, form)) return undefined
  const value = form[key]
  const cells = rule?.cells
  if (!cells || !Array.isArray(value)) return value
  return value.map((row) =>
    Object.fromEntries(Object.entries(row).filter(([k]) => shown(cells[k], row)))
  )
}

import { listAllEntities } from '@/api/entities'
import { t } from '@/i18n'
import type { Entity } from '@/types'
import type {
  PublicationBinding,
  PublicationRelation,
  RelatedField,
  Release,
  RelationMode,
} from '@/types/deck'
import type { PublishedField } from './model'

export function bindings(config: Release) {
  const links = new Map<string, PublicationRelation>()
  for (const p of Object.values(config.publications ?? {})) {
    for (const l of p.relations ?? []) {
      const fields = new Map(links.get(l.relation)?.fields.map((f) => [f.property, f]))
      for (const f of l.fields) fields.set(f.property, f)
      links.set(l.relation, { ...l, fields: [...fields.values()] })
    }
  }
  return [...links.values()]
}

export function linkParams(l: PublicationRelation) {
  return {
    world: l.world,
    fields: [...l.fields.map((f) => f.property), ...(l.available ? [l.available] : [])].join(','),
  }
}
export async function targets(l: PublicationRelation, linked: string[]) {
  const rows: Entity[] = []
  const params = linkParams(l)
  const missing = [...new Set(linked)]
  for (let i = 0; i < missing.length; i += 75) {
    const only_ids = missing.slice(i, i + 75).join(',')
    const result = await listAllEntities(l.target, { ...params, only_ids })
    if (result.meta.has_more) throw Error(t('release.incomplete'))
    rows.push(...result.data)
  }
  return rows.filter(
    (x) => x._world?.face === l.face && (!l.available || x.properties[l.available] === true)
  )
}
export function linkKey(l: PublicationRelation, id: string, f: RelatedField) {
  return [l.relation, id, f.property].join('/')
}
export function permitted(p: PublicationBinding, key: string) {
  if (p.fields.some((f) => f.property === key)) return true
  const [relation, id, property, ...rest] = key.split('/')
  return (
    !!id &&
    !rest.length &&
    p.relations?.some(
      (l) => l.relation === relation && l.fields.some((f) => f.property === property)
    ) === true
  )
}

export interface LinkedValue extends PublishedField {
  mode: RelationMode
  target: string
  relation: string
  heading: string
  field: RelatedField
}
function ids(row: Entity, l: PublicationRelation) {
  return [...(row.relations?.[l.relation] ?? [])].sort()
}
export function resolveLinks(l: PublicationRelation, source: Entity, rows: Entity[]) {
  const byId = new Map(rows.map((x) => [x.id, x]))
  const values: LinkedValue[] = []
  const missing: string[] = []
  for (const id of ids(source, l)) {
    const row = byId.get(id)
    if (!row) {
      missing.push(id)
      continue
    }
    for (const field of l.fields) {
      const value = row.properties[field.property]
      if (
        (value == null && row._redacted?.includes(field.property)) ||
        (field.required && !String(value ?? '').trim())
      )
        missing.push(id)
      values.push({
        key: linkKey(l, id, field),
        label: field.label,
        value: String(value ?? ''),
        mode: field.mode ?? l.mode ?? 'tracked',
        heading: l.label,
        relation: l.relation,
        target: id,
        field,
      })
    }
  }
  return { values, missing }
}
export function asField({ key, label, value }: PublishedField): PublishedField {
  return { key, label, value }
}

export async function capture(config: Release, row: Entity) {
  const links = bindings(config)
  const results = await Promise.all(
    links.map(async (l) => resolveLinks(l, row, await targets(l, ids(row, l))))
  )
  if (results.some((r) => r.missing.length)) throw Error(t('release.unavailable'))
  return results.flatMap((r) => r.values.map(asField))
}

export function inspectLinks(
  l: PublicationRelation,
  approved: Entity,
  draft: Entity,
  rows: Entity[],
  baseline: PublishedField[]
) {
  const { values, missing } = resolveLinks(l, approved, rows)
  const saved = baseline.filter((f) => f.key.startsWith(l.relation + '/'))
  const members = ids(approved, l)
  const membership =
    JSON.stringify(members) !== JSON.stringify(ids(draft, l)) ||
    saved.some((f) => !members.includes(f.key.split('/')[1] ?? ''))
  const changed = values.filter((f) => {
    const previous = saved.find((item) => item.key === f.key)
    return !previous || (f.field.requires_review && previous.value !== f.value)
  })
  return { values, missing, membership, changed }
}

export function projectLinks(
  values: LinkedValue[],
  selected: Set<string>,
  frozen: PublishedField[],
  refresh: boolean
) {
  return values
    .filter((f) => selected.has(f.key))
    .flatMap((f) => {
      const old = frozen.find((o) => o.key === f.key)
      const value = f.mode === 'snapshot' && !refresh && old ? old.value : f.value
      return value.trim() ? [asField({ ...f, value })] : []
    })
}

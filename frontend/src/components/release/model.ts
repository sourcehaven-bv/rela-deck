import { capture, permitted } from './dependencies'
import { ApiError, getErrorMessage } from '@/api/errors'
import { listVersions, getVersion } from '@/api/history'
import type { Release, PublicationBinding } from '@/types/deck'
import { createEntity, getEntity, listAllEntities, updateEntity } from '@/api/entities'
import { invokeCopy } from '@/api/copies'
import { t } from '@/i18n'
import type { Entity } from '@/types'
import type { ViewSection } from '@/api/views'

export interface ReleaseField {
  property: string
  label: string
  widget?: string
  render?: string
}
export interface Group {
  heading: string
  fields: ReleaseField[]
}
export interface PublishedField {
  key: string
  label: string
  value: string
}

export function groupsFrom(sections: ViewSection[]): Group[] {
  return sections
    .filter((s) => s.display === 'properties')
    .map((s) => ({
      heading: s.heading,
      fields: (s.fields ?? []).flatMap((f) =>
        f.property && !f.inaccessible
          ? [{ property: f.property, label: f.label, widget: f.widget, render: f.render }]
          : []
      ),
    }))
    .filter((g) => g.fields.length)
}

export function projectFields(
  groups: Group[],
  source: Entity,
  selected: Set<string>
): PublishedField[] {
  return groups
    .flatMap((g) => g.fields)
    .flatMap(({ property, label }) => {
      const value = source.properties[property]
      if (!selected.has(property) || value == null || String(value).trim() === '') return []
      return [
        {
          key: property,
          label,
          value: String(value).replace(/^(\d{4}-\d\d-\d\d)T00:00:00Z$/, '$1'),
        },
      ]
    })
}

export function readFields(row: Entity | undefined, payload: string): PublishedField[] {
  if (!row) return []
  const value: unknown = JSON.parse(String(row.properties[payload]))
  if (
    !Array.isArray(value) ||
    !value.every(
      (f) =>
        f && typeof f.key === 'string' && typeof f.label === 'string' && typeof f.value === 'string'
    )
  )
    throw Error(t('release.invalid'))
  return value
}

export function releaseError(err: unknown) {
  if (err instanceof ApiError && err.code === 'copy_guard_failed') {
    const messages = err.validationErrors.map((e) => e.message).filter(Boolean)
    if (messages.length) return messages.join(' ')
  }
  return getErrorMessage(err)
}
export function allowed(row: Entity | undefined, name: string) {
  return row?._copies?.some((c) => c.name === name && c.allowed) ?? false
}

async function optional<T>(read: () => Promise<T>) {
  try {
    return await read()
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) return undefined
    throw e
  }
}

export async function records(type: string, filter?: Record<string, string>) {
  const res = await listAllEntities(type, filter)
  if (res.meta.has_more) throw Error(t('release.incomplete'))
  return res
}

export function workflow(type: string, id: string, config: Release) {
  const v = config.versions
  const draft = id + '@' + v.draft
  const review = id + '@' + v.review
  const edition = (row?: Entity) => Number(row?.properties[v.number] ?? 0)
  const revisions = new Map<number, number>()
  const revision = (number: number) => revisions.get(number) ?? number
  async function history() {
    const timeline = await optional(() => listVersions(type, review))
    if (timeline && timeline.face !== v.review) throw Error(t('release.invalid'))
    const versions = timeline?.versions ?? []
    if (!v.atomic) return versions.map((row) => row.version).reverse()
    revisions.clear()
    for (const row of versions) {
      if (row.origin?.definition === v.snapshot) revisions.set(revisions.size + 1, row.version)
    }
    return [...revisions.keys()].reverse()
  }
  async function read(number: number) {
    const row = (await getVersion(type, review, revision(number))).entity
    if (edition(row) !== number) throw Error(t('release.invalid'))
    return row
  }
  async function snapshot(number: number) {
    if (v.atomic) {
      const result = await invokeCopy(v.snapshot, id, undefined, { expected_sequence: number - 1 })
      if (result.sequence !== number || !result.version) throw Error(t('release.capture'))
      revisions.set(number, result.version)
      return
    }
    const fresh = await getEntity(type, draft)
    if (edition(fresh) > number || !allowed(fresh, v.snapshot)) throw Error(t('release.stale'))
    const token = fresh._versions?.properties?.[v.number]
    await updateEntity(type, draft, {
      properties: {
        [v.number]: number,
        ...(v.dependencies
          ? { [v.dependencies]: JSON.stringify(await capture(config, fresh)) }
          : {}),
      },
      ...(token ? { preconditions: { properties: { [v.number]: token } } } : {}),
    })
    await invokeCopy(v.snapshot, id)
    for (let i = 0; i < 30; i++) {
      if ((await history()).includes(number)) return
      await new Promise((resolve) => setTimeout(resolve, 200))
    }
    throw Error(t('release.capture'))
  }
  async function approve(number: number, withoutReview = false) {
    const name = withoutReview ? v.approve_without_review : v.approve
    const row = await getEntity(type, review)
    if (edition(row) !== number || !name || !allowed(row, name)) throw Error(t('release.stale'))
    if (v.atomic && v.approve_without_review)
      await invokeCopy(name, id, undefined, { expected_sequence: number })
    else await invokeCopy(name, id)
  }
  return {
    id,
    type,
    config,
    draft,
    review,
    edition,
    revision,
    history,
    read,
    snapshot,
    approve,
    approved: () => optional(() => getEntity(type, id + '@' + v.approved)),
  }
}
export type Workflow = ReturnType<typeof workflow>

export function publicGroups(groups: Group[], p: PublicationBinding) {
  const include = new Set(p.fields.map((f) => f.property))
  return groups
    .map((g) => ({ ...g, fields: g.fields.filter((f) => include.has(f.property)) }))
    .filter((g) => g.fields.length)
}

export function selectionKeys(row: Entity | undefined, p: PublicationBinding) {
  if (!row) return []
  const raw: unknown = JSON.parse(String(row.properties[p.payload]))
  if (p.projection && Array.isArray(raw) && raw.every((v) => typeof v === 'string'))
    return raw as string[]
  return readFields(row, p.payload).map((f) => f.key)
}
export function encodeSelection(p: PublicationBinding, fields: PublishedField[]) {
  return JSON.stringify(p.projection ? fields.map((f) => f.key) : fields)
}
export function selectedKeys(p: PublicationBinding, draft?: Entity) {
  const saved = new Set(selectionKeys(draft, p))
  return new Set(
    p.fields
      .filter((f) => f.required || (draft ? saved.has(f.property) : f.default))
      .map((f) => f.property)
  )
}

export function destination(rootType: string, id: string, p: PublicationBinding) {
  const pubId = p.prefix + id
  const address = pubId + '@' + p.selection
  const selection = () => getEntity(p.entity, address)
  const sequence = (row: Entity) => Number(row.properties[p.number])
  async function loadPublication() {
    const [draft, site] = await Promise.all([
      optional(selection),
      listAllEntities(p.entity, { world: p.world, ['filter[' + p.record + ']']: id }),
    ])
    if (site.meta.has_more) throw Error(t('release.incomplete'))
    const live = site.data.find(
      (x) => x.id === pubId && x._world?.face === p.published && x.properties[p.state] === p.online
    )
    return { draft, live }
  }
  async function saveSelection(
    draft: Entity | undefined,
    number: number,
    fields: PublishedField[]
  ) {
    if (fields.some((f) => !permitted(p, f.key))) throw Error(t('release.invalid'))
    const properties = {
      [p.record]: id,
      [p.number]: number,
      [p.state]: p.selection,
      [p.payload]: encodeSelection(p, fields),
    }
    if (!draft) {
      await createEntity(p.entity, {
        id: pubId,
        face: p.selection,
        relations: { [p.relation]: { data: [{ type: rootType, id }] } },
        properties,
      })
    } else {
      const tokens = draft._versions?.properties
      if (!tokens?.[p.payload] || !tokens[p.number]) throw Error(t('release.stale'))
      await updateEntity(p.entity, address, {
        properties,
        preconditions: {
          properties: Object.fromEntries(
            Object.keys(properties).flatMap((k) => (tokens[k] ? [[k, tokens[k]]] : []))
          ),
        },
      })
    }
    const saved = await selection()
    if (saved.properties[p.payload] !== properties[p.payload] || sequence(saved) !== number)
      throw Error(t('release.stale'))
    return saved
  }
  async function publish(
    action: 'publish' | 'withdraw',
    expected: Entity,
    proposal?: PublishedField[],
    refresh_snapshots = false
  ) {
    const fresh = await selection()
    if (
      !allowed(fresh, p[action]) ||
      fresh.properties[p.payload] !== expected.properties[p.payload] ||
      sequence(fresh) !== sequence(expected)
    )
      throw Error(t('release.stale'))
    if (p.projection && action === 'publish') {
      const expected_payload = String(expected.properties[p.payload])
      const result = await invokeCopy(p.publish, pubId, undefined, {
        expected_payload,
        preview: true,
        refresh_snapshots,
      })
      if (
        !result.preview ||
        JSON.stringify(JSON.parse(result.preview)) !== JSON.stringify(proposal)
      )
        throw Error(t('release.stale'))
      await invokeCopy(p.publish, pubId, undefined, {
        expected_payload,
        expected_projection: result.preview,
        refresh_snapshots,
      })
    } else await invokeCopy(p[action], pubId)
  }
  return { sequence, loadPublication, saveSelection, publish }
}

export function reviewLinks(config: Release, row: Entity, other?: Entity) {
  const key = config.versions.dependencies
  if (!key) return []
  const extract = (value?: Entity) => new Map(readFields(value, key).map((f) => [f.key, f]))
  const now = extract(row),
    prior = extract(other)
  const fields = [...new Set([...now.keys(), ...prior.keys()])].map((id) => {
    const value = now.get(id)?.value,
      before = prior.get(id)?.value
    return {
      property: id,
      label: (now.get(id) ?? prior.get(id))?.label + ' · ' + id.split('/')[1],
      value,
      before,
      changed: !!other && value !== before,
    }
  })
  return fields.length ? [{ heading: t('release.linked'), fields }] : []
}

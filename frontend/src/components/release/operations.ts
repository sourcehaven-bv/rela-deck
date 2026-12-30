import { listEntities } from '@/api/entities'
import type { Entity } from '@/types'
import type { DeckSettings, PublicationBinding, Release } from '@/types/deck'
import { delivery, receipt } from './delivery'
import { targets, inspectLinks } from './dependencies'
import { readFields } from './model'

export interface Destination {
  root: string
  tab: string
  release: Release
  binding: PublicationBinding
}
export function destinations(deck: DeckSettings) {
  const result: Destination[] = []
  for (const [root, page] of Object.entries(deck.entity_pages ?? {})) {
    const release = page.release
    if (!release) continue
    for (const [tab, binding] of Object.entries(release.publications ?? {}))
      if (binding.inbox && binding.impact_world) result.push({ root, release, tab, binding })
  }
  return result
}
export async function batch(type: string, world: string | undefined, ids: string[]) {
  const rows = new Map<string, Entity>()
  for (let i = 0; i < ids.length; i += 75) {
    const res = await listEntities(type, {
      only_ids: ids.slice(i, i + 75).join(','),
      world,
      per_page: 100,
    })
    for (const row of res.data) rows.set(row.id, row)
  }
  return rows
}
export async function inspectPage(
  dest: Destination,
  page: number,
  target?: { type: string; id: string }
) {
  const { root, release, binding: p } = dest
  const links = p.relations ?? []
  let only_ids: string | undefined
  let total: number | undefined
  if (target) {
    const sources = await batch(target.type, p.impact_world, [target.id])
    const row = sources.get(target.id)
    const ids = [
      ...new Set(
        links
          .filter((l) => l.target === target.type && l.inverse)
          .flatMap((l) => row?.relations?.[l.inverse ?? ''] ?? [])
      ),
    ]
    total = ids.length
    only_ids = ids.slice((page - 1) * 50, page * 50).join(',')
    if (!only_ids) return { rows: [], total }
  }
  const res = await listEntities(p.entity, {
    world: p.impact_world,
    page: target ? 1 : page,
    per_page: 50,
    only_ids,
  })
  const pubs = res.data.filter((row) => row._world?.face === p.published)
  const ids = pubs.map((row) => String(row.properties[p.record]))
  const [approved, drafts, info, peers] = await Promise.all([
    batch(root, p.impact_world, ids),
    batch(root, undefined, ids),
    receipt(p),
    Promise.all(
      links.map((l) =>
        targets(l, [
          ...new Set(
            pubs.flatMap((pub) =>
              readFields(pub, p.payload)
                .filter((f) => f.key.startsWith(l.relation + '/'))
                .map((f) => f.key.split('/')[1] ?? '')
            )
          ),
        ])
      )
    ),
  ])
  const rows = await Promise.all(
    pubs.map(async (pub) => {
      const id = String(pub.properties[p.record])
      const source = approved.get(id)
      const draft = drafts.get(id)
      const live = pub.properties[p.state] === p.online ? pub : undefined
      const site = await delivery(p, info, pub.id, live)
      const fields = readFields(live, p.payload)
      const reasons = new Set<string>()
      const changes: string[] = []
      const policies = new Set<string>()
      if (!source || !draft) reasons.add('blocked')
      else {
        if (Number(source.properties[release.versions.number]) !== Number(pub.properties[p.number]))
          reasons.add('editionReady')
        for (const [i, l] of links.entries()) {
          const key = release.versions.dependencies
          const check = inspectLinks(
            l,
            source,
            draft,
            peers[i] ?? [],
            key ? readFields(source, key) : []
          )
          if (check.membership) reasons.add('needsReview')
          for (const item of fields.filter((f) => f.key.startsWith(l.relation + '/'))) {
            const [, peer, prop] = item.key.split('/')
            if (target && peer !== target.id) continue
            const rule = l.fields.find((f) => f.property === prop)
            if (!rule) continue
            const mode = rule.requires_review
              ? 'reviewRequired'
              : (rule.mode ?? l.mode ?? 'tracked') + 'Mode'
            policies.add(mode === 'snapshotMode' ? 'frozenMode' : mode)
            const current = peers[i]?.find((r) => r.id === peer)
            if (!current) {
              reasons.add('blocked')
              continue
            }
            if (String(current.properties[rule.property] ?? '') !== item.value) {
              changes.push(item.label)
              reasons.add(
                rule.requires_review
                  ? 'needsReview'
                  : mode === 'frozenMode' || mode === 'snapshotMode'
                    ? 'frozenMode'
                    : 'changedFields'
              )
            }
          }
        }
      }
      if (!live) reasons.add('offline')
      if (p.delivery && site.state !== 'confirmed') reasons.add('delivery_' + site.state)
      if (!reasons.size) reasons.add('upToDate')
      return {
        id,
        title: fields[0]?.value ?? id,
        reasons: [...reasons],
        changes,
        policies: [...policies],
        site,
      }
    })
  )
  return { rows, total: total ?? res.meta.total }
}

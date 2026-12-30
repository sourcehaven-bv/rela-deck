import { getEntity } from '@/api/entities'
import type { Entity } from '@/types'
import type { PublicationBinding } from '@/types/deck'
import { readFields } from './model'

interface Receipt {
  status: string
  build: number
  release: string
  confirmed: Record<string, { version: number; hash: string }>
}

export async function receipt(p: PublicationBinding): Promise<Receipt | undefined> {
  if (!p.delivery || !p.receipt) return
  try {
    const row = await getEntity(p.delivery, p.receipt)
    const { status, build, release, confirmed, checked } = row.properties
    if (!(Date.parse(String(checked)) > Date.now() - 120000)) return
    return {
      status: String(status),
      build: Number(build),
      release: String(release),
      confirmed: JSON.parse(String(confirmed ?? '{}')),
    }
  } catch {
    return
  }
}

export async function delivery(
  p: PublicationBinding,
  r: Receipt | undefined,
  id: string,
  live?: Entity
) {
  const item = r?.confirmed[id]
  const online = item?.version
  let state = 'unknown'
  if (r && r.status !== 'unknown' && globalThis.crypto?.subtle) {
    const bytes = new TextEncoder().encode(
      JSON.stringify(readFields(live, p.payload).map((f) => [f.key, f.label, f.value]))
    )
    const hash = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)))
      .map((v) => v.toString(16).padStart(2, '0'))
      .join('')
    const matches = live
      ? online === Number(live.properties[p.number]) && item?.hash === hash
      : !item
    state = r.status === 'failed' ? 'failed' : matches ? 'confirmed' : 'waiting'
  }
  return { online, state, build: r?.build, release: r?.release }
}

const messages: Record<string, string> = {
  delivery_confirmed: 'release.delivery_confirmed',
  delivery_waiting: 'release.delivery_waiting',
  delivery_unknown: 'release.delivery_unknown',
  delivery_failed: 'release.delivery_failed',
  blocked: 'release.blocked',
  editionReady: 'release.editionReady',
  needsReview: 'release.needsReview',
  changedFields: 'release.changedFields',
  upToDate: 'release.upToDate',
  offline: 'release.offline',
  frozenMode: 'release.frozenMode',
  trackedMode: 'release.trackedMode',
  liveMode: 'release.liveMode',
  reviewRequired: 'release.reviewRequired',
}
export function operationKey(value: string) {
  return messages[value] ?? 'release.delivery_unknown'
}

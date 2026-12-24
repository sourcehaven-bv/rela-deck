import type { AssignValues } from '@/api/assign'

/** The related entities of one relation, as a create form's prefill names them. */
export type PeersByRelation = Record<string, { id: string; type: string }[]>

/** The relations an `/_assign` answer sets, without those that name nothing. */
export function assignRelations(values: AssignValues | undefined): PeersByRelation {
  const out: PeersByRelation = {}
  for (const [relation, ops] of Object.entries(values?.relations ?? {})) {
    const peers = ops.data ?? ops.add ?? []
    if (peers.length > 0) out[relation] = peers.map(({ id, type }) => ({ id, type }))
  }
  return out
}

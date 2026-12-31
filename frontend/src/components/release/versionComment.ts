import type { Comment } from '@/api/comments'

export function versionComment(note: Comment, version: number, legacy: string): Comment[] {
  const prefix = version + '/'
  if (note.anchor.kind === 'version')
    return note.anchor.ref.startsWith(prefix)
      ? [{ ...note, anchor: { ...note.anchor, ref: note.anchor.ref.slice(prefix.length) } }]
      : []
  return note.body.startsWith(legacy) ? [{ ...note, body: note.body.slice(legacy.length) }] : []
}

import { batch } from './operations'
import type { ReviewBinding } from '@/types/deck'
import type { Entity } from '@/types'

export function personName(person: Entity, binding: ReviewBinding) {
  return String(person._title || person.properties[binding.display] || person.id)
}

export async function namedComments(
  notes: Comment[],
  binding: ReviewBinding,
  people: Entity[] = []
) {
  const names = new Map(people.map((person) => [person.id, personName(person, binding)]))
  const ids = [...new Set(notes.map((note) => note.author).filter((id) => id && !names.has(id)))]
  if (ids.length) {
    const rows = await batch(binding.recipients, undefined, ids).catch(
      () => new Map<string, Entity>()
    )
    for (const [id, person] of rows) names.set(id, personName(person, binding))
  }
  return notes.map((note) => ({ ...note, author: names.get(note.author) ?? note.author }))
}

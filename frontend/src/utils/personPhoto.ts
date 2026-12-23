import { attachmentFileUrl } from '@/api/attachments'
import type { Entity, EntityType } from '@/types'
import { entityRef } from './entityRef'
import { fileRefNames } from './fileRefs'

/**
 * The URL of the first file in `property` of `person`, for an `<img>`.
 *
 * It is built from the properties the server sent for this reader, so a
 * hidden photo gives no URL, and the download route checks the reader again.
 * Only a `file` property counts: a text property could hold a URL on another
 * host. Undefined when there is no photo, or the type has no known plural.
 */
export function personPhotoUrl(
  person: Entity | undefined,
  property: string | undefined,
  type: EntityType | undefined
): string | undefined {
  if (!person || !property || type?.properties[property]?.type !== 'file') return undefined
  const name = fileRefNames(person.properties[property])[0]
  if (!name) return undefined
  try {
    return attachmentFileUrl(person.type, entityRef(person), property, name)
  } catch {
    return undefined
  }
}

import type { ViewEntity, ViewSection } from '@/api/views'
import type { ParentLineConfig } from '@/types/deck'

/** The section of `ui.deck.entity_pages.<type>.parent_line`, as a line above the title. */
export interface ParentLine {
  heading: string
  parents: ViewEntity[]
  /** The parents whose link the reader may remove. */
  unlinkable: { id: string; title: string }[]
}

/**
 * Takes the parent line out of the sections. `sections` keeps its length,
 * because the page addresses a section by its index; `index` is the one not to
 * draw, or -1. The incoming field of `relation` only carries the right to
 * unlink, so it is taken out of its entry section.
 */
export function splitParentLine(all: ViewSection[], config: ParentLineConfig | undefined) {
  const index = config
    ? all.findIndex((s) => s.source === config.source && s.display === 'cards')
    : -1
  if (!config || index === -1) return { line: null, sections: all, index: -1 }

  const isRightsField = (field: NonNullable<ViewSection['fields']>[number]) =>
    !!config.relation && field.relation === config.relation && field.direction === 'incoming'
  const rights = all.flatMap((section) => section.fields ?? []).find(isRightsField)
  const parents = all[index].entities ?? []
  const shown = new Set(parents.map((p) => p.id))
  const line: ParentLine | null = parents.length
    ? {
        heading: all[index].heading,
        parents,
        unlinkable:
          rights?.removable === true ? (rights.targets ?? []).filter((p) => shown.has(p.id)) : [],
      }
    : null
  const sections = all.map((section) =>
    section.fields?.some(isRightsField)
      ? { ...section, fields: section.fields.filter((field) => !isRightsField(field)) }
      : section
  )
  return { line, sections, index }
}

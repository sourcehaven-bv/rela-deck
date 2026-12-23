import { computed, ref } from 'vue'
import { getEntityRelations } from '@/api'
import { useSchemaStore } from '@/stores'
import type { RelationEntry, RelationType } from '@/types'

interface ParentLink {
  relation: string
  peer: string
  as: 'from' | 'to'
}

/** The entity a new one is created under. `id` may name a face. */
export interface FormParent {
  type: string
  id: string
}

// The one type the link relation allows for the parent, if it is one.
function onlyParentType(link: ParentLink, relation?: RelationType): string | undefined {
  const types = (link.as === 'to' ? relation?.from : relation?.to) ?? []
  return types.length === 1 ? types[0] : undefined
}

/**
 * Defaults for incoming relation fields of a create form, read from the entity
 * the new one is created under (`ui.deck.forms.<id>.relation_from_parent`).
 *
 * The read uses the user's own session. A refused, failed and empty read all
 * give no default, so the form does not tell them apart. Nothing is written
 * here: the relation field selects the default and the form saves it.
 * `record` stores who last set a field; a choice of the user ends its default.
 */
export function useParentRelationDefaults(options: {
  settings: () => Record<string, string> | undefined
  link: () => ParentLink | null
  /** The entity a host links the new one to after the save; used when there is no `link`. */
  parent: () => FormParent | undefined
  typeOfId: (id: string) => string | undefined
  hasPrefill: (relation: string) => boolean
}) {
  const schemaStore = useSchemaStore()
  const read = ref<Record<string, RelationEntry[]>>({})
  const changed = ref(new Set<string>())
  const applied = ref(new Set<string>())
  let generation = 0

  function linkedParent(link: ParentLink): FormParent | undefined {
    const type =
      options.typeOfId(link.peer) ??
      onlyParentType(link, schemaStore.getRelationType(link.relation))
    return type ? { type, id: link.peer } : undefined
  }

  async function load() {
    const current = ++generation
    read.value = {}
    const link = options.link()
    const settings = Object.entries(options.settings() ?? {})
    if (settings.length === 0) return
    const parent = link ? linkedParent(link) : options.parent()
    if (!parent) return
    const { type, id } = parent
    const readable = settings.filter(([, parentRelation]) =>
      schemaStore.getRelationType(parentRelation)?.to.includes(type)
    )
    await Promise.all(
      readable.map(async ([relation, parentRelation]) => {
        const entries = await getEntityRelations(type, id, parentRelation, 'incoming').catch(
          (): RelationEntry[] => []
        )
        if (current === generation) read.value[relation] = entries
      })
    )
  }

  function cancel() {
    generation++
  }

  const defaults = computed(() =>
    Object.fromEntries(
      Object.entries(read.value).filter(
        ([relation, entries]) =>
          entries.length > 0 && !changed.value.has(relation) && !options.hasPrefill(relation)
      )
    )
  )

  function record(relation: string, isDefault: boolean) {
    if (isDefault) {
      applied.value.add(relation)
    } else {
      applied.value.delete(relation)
      changed.value.add(relation)
    }
  }

  function reset() {
    changed.value.clear()
    applied.value.clear()
  }

  return { defaults, load, cancel, record, reset, isApplied: (r: string) => applied.value.has(r) }
}

import { computed, shallowRef, watch } from 'vue'
import type { ViewSection, ViewSectionField } from '@/api/views'
import type { Entity, PropertyDef } from '@/types'
import { workspaceReadOnly } from '@/api/workspaceReadOnly'
import { useShowEmptyFields } from '@/composables/useShowEmptyFields'
import {
  emptyFieldKeys,
  fieldKey,
  filledFieldKeys,
  sectionHidesEmptyFields,
  type EmptyFieldContext,
} from '@/utils/emptyFields'

const NONE: ReadonlySet<string> = Object.freeze(new Set<string>())

export interface EmptyFieldHidingOptions {
  sections: () => ViewSection[]
  entry: () => Entity | null
  servedRef: () => string | null
  hasComments: (property: string) => boolean
  /** A reactive read of the comments, so a field kept for them joins the kept set. */
  comments: () => unknown
  getPropertyDef: (entityType: string, property: string) => PropertyDef | undefined
  getInverseName: (relation: string) => string | undefined
  /**
   * Whether the page offers the toggle on this section. False keeps its empty
   * fields hidden, whatever the reader chose where it is offered.
   */
  toggleOffered: (section: ViewSection) => boolean
}

/**
 * Which fields of the entity page's `hide_empty_fields` sections are hidden.
 *
 * A field the page has shown with a value or comments, or that the user
 * edited, is kept until the served entity changes, so clearing it in place,
 * deleting its last comment or a reload does not pull it from under the
 * user. Not kept are fields shown only by the toggle, and an empty relation
 * shown only because the reader can fill it. `emptyKeys` are the fields hidden
 * while the toggle is off; `hiddenKeys` those hidden now.
 */
export function useEmptyFieldHiding(opts: EmptyFieldHidingOptions) {
  const { showEmptyFields, setShowEmptyFields } = useShowEmptyFields()
  const kept = shallowRef<ReadonlySet<string>>(NONE)
  let keptFor: string | null = null

  function contextFor(ent: Entity): EmptyFieldContext {
    return {
      entityType: ent.type,
      properties: ent.properties,
      redacted: ent._redacted,
      attachments: ent._attachments,
      fieldVerdicts: ent._fields,
      hasComments: opts.hasComments,
      getPropertyDef: opts.getPropertyDef,
      canWriteIncoming: (relation) => !workspaceReadOnly.value && !!opts.getInverseName(relation),
    }
  }

  watch(
    [opts.servedRef, opts.sections, opts.entry, opts.comments],
    ([ref, sections, ent]) => {
      const fresh = ref !== keptFor
      keptFor = ref
      const next = new Set(fresh ? [] : kept.value)
      if (ent) {
        const ctx = contextFor(ent)
        for (const section of sections) {
          if (!sectionHidesEmptyFields(section)) continue
          for (const key of filledFieldKeys(section.fields, ctx)) next.add(key)
        }
      }
      if (fresh || next.size !== kept.value.size) kept.value = next
    },
    { immediate: true }
  )

  const emptyBySection = computed(() => {
    const out = new Map<ViewSection, ReadonlySet<string>>()
    const ent = opts.entry()
    if (!ent) return out
    const ctx = contextFor(ent)
    for (const section of opts.sections()) {
      if (sectionHidesEmptyFields(section)) {
        out.set(section, emptyFieldKeys(section.fields, ctx, kept.value))
      }
    }
    return out
  })

  function keep(key: string) {
    if (kept.value.has(key)) return
    kept.value = new Set([...kept.value, key])
  }

  function allEmpty(section: ViewSection): boolean {
    const empty = emptyKeys(section)
    if (empty.size === 0) return false
    return (section.fields ?? []).every((f) => {
      const key = fieldKey(f)
      return key === undefined || empty.has(key)
    })
  }

  function emptyKeys(section: ViewSection): ReadonlySet<string> {
    return emptyBySection.value.get(section) ?? NONE
  }

  function hiddenKeys(section: ViewSection): ReadonlySet<string> {
    return showEmptyFields.value && opts.toggleOffered(section) ? NONE : emptyKeys(section)
  }

  function visibleFields(section: ViewSection): ViewSectionField[] | undefined {
    const hidden = hiddenKeys(section)
    if (hidden.size === 0) return section.fields
    return section.fields?.filter((f) => !hidden.has(fieldKey(f) ?? ''))
  }

  return {
    showEmptyFields,
    setShowEmptyFields,
    emptyKeys,
    hiddenKeys,
    visibleFields,
    allEmpty,
    keep,
  }
}

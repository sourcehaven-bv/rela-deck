import { onBeforeUnmount, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { getErrorMessage } from '@/api'
import { listAllEntities, listRows, withSortFallback, type EntityPatch } from '@/api/entities'
import { isCancelledFetch } from '@/api/errors'
import { UNDO_TOAST_MS } from '@/composables/useBulkDelete'
import { useEntitiesStore, useSchemaStore, useUIStore } from '@/stores'
import type { ChecklistConfig, Entity, ListParams, SortSpec } from '@/types'
import { entityDisplayTitle } from '@/utils/entityDisplay'
import { entityRef } from '@/utils/entityRef'
import { listBaseParams, sortParam } from '@/utils/listParams'
import { toggleCellState } from '@/utils/toggleCell'

export interface ChecklistOptions {
  config: () => ChecklistConfig
  /** The rows the card shows, in its order. */
  rows: () => Entity[]
  /** The card's own sort, which the server used to pick the rows. */
  sort: () => SortSpec[] | undefined
  world: () => string | undefined
}

/** One row's checkbox. A disabled box still shows whether the row is done. */
export interface ChecklistBox {
  checked: boolean
  disabled: boolean
}

/**
 * Ticks the rows of a dashboard checklist (`ui.deck.checklists:`).
 *
 * The card's rows carry no permissions, so the list behind the card is read
 * once more for each row's `_actions`, `_fields` and `_versions`; a row that
 * read does not return stays disabled. A tick is an ordinary PATCH guarded
 * by the token of the value on screen, so it cannot overwrite a change made
 * since. The server decides whether it is allowed. Unticking and the toast's
 * Undo write back the value the row had before it was ticked here; a row
 * that was done from the start has no such value and stays locked.
 * `unavailable` is set when the permissions could not be read.
 */
export function useChecklist(opts: ChecklistOptions) {
  const { t } = useI18n()
  const schemaStore = useSchemaStore()
  const entitiesStore = useEntitiesStore()
  const uiStore = useUIStore()

  const held = ref<Map<string, Entity>>(new Map())
  const previous = ref<Map<string, unknown>>(new Map())
  const pending = ref<Map<string, boolean>>(new Map())
  const unavailable = ref(false)
  let controller: AbortController | null = null

  async function load() {
    controller?.abort()
    const ctl = new AbortController()
    controller = ctl
    const { list } = opts.config()
    const listConfig = schemaStore.getList(list)
    const count = opts.rows().length
    if (!listConfig || count === 0) return
    const params: ListParams = { ...listBaseParams(list, listConfig), per_page: 100 }
    const sort = opts.sort()
    if (sort?.length) params.sort = sortParam(sort)
    const world = opts.world()
    if (world) params.world = world
    try {
      const res = await withSortFallback(params, (p) =>
        listConfig.entity
          ? listAllEntities(listConfig.entity, p, ctl.signal, { maxRows: count })
          : listRows(list, p, ctl.signal)
      )
      held.value = new Map(res.data.map((e) => [e.id, e]))
      unavailable.value = false
    } catch (err) {
      if (isCancelledFetch(err)) return
      console.error('Checklist permissions load error:', err)
      held.value = new Map()
      unavailable.value = true
    }
  }

  function resolve(entity: Entity) {
    const { property, done } = opts.config()
    const before = previous.value.get(entity.id)
    const off = typeof before === 'string' ? before : undefined
    const state = toggleCellState(
      entity,
      { property, on: done, off },
      schemaStore.movesForProperty(property, entity.type)
    )
    const locked = state.checked && !previous.value.has(entity.id)
    return { ...state, disabled: state.disabled || locked, target: state.checked ? before : done }
  }

  function box(row: Entity): ChecklistBox {
    const { property, done } = opts.config()
    const entity = held.value.get(row.id)
    if (!entity) return { checked: row.properties[property] === done, disabled: true }
    const { checked, disabled } = resolve(entity)
    return { checked: pending.value.get(row.id) ?? checked, disabled }
  }

  function busy(id: string): boolean {
    return pending.value.has(id)
  }

  async function write(id: string, checked: boolean): Promise<boolean> {
    const entity = held.value.get(id)
    if (!entity || busy(id)) return false
    const state = resolve(entity)
    if (state.disabled || state.checked === checked) return false
    const { property } = opts.config()
    const before = entity.properties[property]
    const token = entity._versions?.properties?.[property]
    const patch: EntityPatch = {
      properties: { [property]: state.target ?? null },
      ...(token ? { preconditions: { properties: { [property]: token } } } : {}),
    }
    pending.value.set(id, checked)
    try {
      const saved = await entitiesStore.update(entity.type, entityRef(entity), patch)
      held.value.set(id, { ...entity, ...saved })
      if (checked) previous.value.set(id, before)
      else previous.value.delete(id)
      return true
    } catch (err) {
      uiStore.error(getErrorMessage(err))
      void load()
      return false
    } finally {
      pending.value.delete(id)
    }
  }

  async function toggle(row: Entity) {
    const checked = !box(row).checked
    if (!(await write(row.id, checked)) || !checked) return
    const saved = held.value.get(row.id)
    if (!saved || !resolve(saved).checked) return
    const undoable = !resolve(saved).disabled
    uiStore.showToast(
      'success',
      t('dashboard.checklist.done', { title: entityDisplayTitle(row) }),
      undoable ? UNDO_TOAST_MS : undefined,
      undoable ? { label: t('common.undo'), onAction: () => void write(row.id, false) } : undefined
    )
  }

  watch(
    [
      () =>
        opts
          .rows()
          .map((r) => r.id)
          .join('\n'),
      opts.world,
      () => opts.config().list,
    ],
    () => void load(),
    { immediate: true }
  )
  onBeforeUnmount(() => controller?.abort())

  return { box, busy, toggle, unavailable }
}

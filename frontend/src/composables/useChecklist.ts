import { onBeforeUnmount, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { getErrorMessage } from '@/api'
import {
  getEntity,
  listAllEntities,
  listRows,
  withSortFallback,
  type EntityPatch,
} from '@/api/entities'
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
 * The card's rows carry no permissions, so its list is read once more; a row
 * without permissions or a version token is disabled. A tick is a PATCH
 * guarded by that token. Unticking and Undo write back the value from before
 * the tick; a row done from the start has none and stays locked. A done row
 * the list leaves out keeps its last known state, and a refused write rereads
 * its own row only. The list and the world must not change: remount instead.
 * `unavailable` is set when a shown row's permissions could not be read.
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
  const writtenAt = new Map<string, number>()
  let clock = 0
  let controller: AbortController | null = null

  async function load() {
    controller?.abort()
    const ctl = new AbortController()
    controller = ctl
    const { list, property } = opts.config()
    const startedAt = clock
    const listConfig = schemaStore.getList(list)
    const count = opts.rows().length
    if (!listConfig || count === 0) return
    const params: ListParams = {
      ...listBaseParams(list, listConfig),
      per_page: 100,
      field_verdicts: property,
    }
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
      merge(res.data, startedAt)
      unavailable.value = false
    } catch (err) {
      if (isCancelledFetch(err)) return
      console.error('Checklist permissions load error:', err)
      unavailable.value = opts.rows().some((row) => !held.value.has(row.id))
    }
  }

  function merge(rows: Entity[], startedAt: number) {
    const next = new Map(rows.map((e) => [e.id, e]))
    for (const [id, entity] of held.value) {
      const newer = (writtenAt.get(id) ?? 0) > startedAt
      const leftOut = !next.has(id) && isDone(entity)
      if (newer || leftOut || busy(id)) next.set(id, entity)
    }
    held.value = next
    for (const [id, entity] of next) forgetUnlessDone(id, entity)
  }

  function hold(id: string, entity: Entity) {
    held.value.set(id, entity)
    writtenAt.set(id, ++clock)
  }

  function isDone(entity: Entity): boolean {
    const { property, done } = opts.config()
    return entity.properties[property] === done
  }

  function forgetUnlessDone(id: string, entity: Entity) {
    if (!isDone(entity)) previous.value.delete(id)
  }

  async function reread(id: string, entity: Entity) {
    const world = opts.world()
    try {
      const params = world ? { world } : undefined
      const fresh = await getEntity(entity.type, entityRef(entity), params)
      hold(id, fresh)
      forgetUnlessDone(id, fresh)
    } catch (err) {
      console.error('Checklist row reload error:', err)
    }
  }

  function tokenOf(entity: Entity): string | undefined {
    return entity._versions?.properties?.[opts.config().property]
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
    const disabled = state.disabled || locked || !tokenOf(entity)
    return { ...state, disabled, target: state.checked ? before : done }
  }

  function box(row: Entity): ChecklistBox {
    const entity = held.value.get(row.id)
    if (!entity) return { checked: isDone(row), disabled: true }
    const { checked, disabled } = resolve(entity)
    return { checked: pending.value.get(row.id) ?? checked, disabled }
  }

  function busy(id: string): boolean {
    return pending.value.has(id)
  }

  async function write(id: string, checked: boolean): Promise<boolean> {
    const entity = held.value.get(id)
    const token = entity && tokenOf(entity)
    if (!entity || !token || busy(id)) return false
    const state = resolve(entity)
    if (state.disabled || state.checked === checked) return false
    const { property } = opts.config()
    const before = entity.properties[property]
    const patch: EntityPatch = {
      properties: { [property]: state.target ?? null },
      preconditions: { properties: { [property]: token } },
    }
    pending.value.set(id, checked)
    try {
      const saved = await entitiesStore.update(entity.type, entityRef(entity), patch)
      const now = { ...entity, ...saved, _versions: saved._versions }
      hold(id, now)
      if (checked) previous.value.set(id, before)
      forgetUnlessDone(id, now)
      return true
    } catch (err) {
      uiStore.error(getErrorMessage(err))
      pending.value.set(id, !checked)
      await reread(id, entity)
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
    () =>
      opts
        .rows()
        .map((r) => r.id)
        .join('\n'),
    () => void load(),
    { immediate: true }
  )
  onBeforeUnmount(() => controller?.abort())

  return { box, busy, toggle, unavailable }
}

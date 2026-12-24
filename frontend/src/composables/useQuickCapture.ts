import { computed, ref } from 'vue'
import { useQueryCache } from '@pinia/colada'
import { getErrorMessage, getMe } from '@/api'
import { getAssign, type AssignValues } from '@/api/assign'
import { workspaceReadOnly } from '@/api/workspaceReadOnly'
import { useWorld } from '@/composables/useWorld'
import { t } from '@/i18n'
import { entityKeys } from '@/queries/entities'
import { useEntitiesStore } from '@/stores/entities'
import { useSchemaStore } from '@/stores/schema'
import { useUIStore } from '@/stores/ui'
import type { CreateEntity, Entity, EntityType, FormConfig } from '@/types'
import { assignRelations, type PeersByRelation } from '@/utils/assignRelations'
import {
  captureFields,
  captureTextProperty,
  hasRelationDefaults,
  missesRequiredField,
} from '@/utils/captureForm'
import { USER_TOKEN, resolveUserToken } from '@/utils/userToken'

/** One thing the person can capture (`ui.deck.quick_entry`). */
export interface CaptureTarget {
  /** Names the target in `/quick?new=`: its prefix, or its form without one. */
  key: string
  prefix: string
  /** The entity type's label. */
  label: string
  form: string
  list?: string
  entityType: string
  /** Where typed text goes. Undefined: the target only opens its form. */
  textProperty?: string
}

/** A create form to open, with what it starts with. */
export interface CaptureFormRequest {
  target: CaptureTarget
  world?: string
  prefill: { properties: Record<string, unknown>; relations: PeersByRelation }
}

interface QuickCaptureHost {
  onCreated: (entity: Entity) => void
  onForm: (request: CaptureFormRequest) => void
}

/**
 * Creates items from one line of text (TKT-912LF9).
 *
 * A host that outlives the palette owns this, so a create that is refused after
 * the palette closed still opens the form with the text. `create` never makes an
 * item without the defaults of its form and list: when one does not load, or
 * a required field stays empty, or the server refuses, `onForm` gets the text.
 * `cancelOpening` drops a form still being prepared; a running create goes on.
 */
export function useQuickCapture(host: QuickCaptureHost) {
  const schemaStore = useSchemaStore()
  const entitiesStore = useEntitiesStore()
  const ui = useUIStore()
  const queryCache = useQueryCache()
  const { worldParam } = useWorld()
  const phase = ref<'idle' | 'opening' | 'saving'>('idle')
  let opening = 0

  const targets = computed<CaptureTarget[]>(() => {
    const config = schemaStore.quickEntry
    if (!config || workspaceReadOnly.value) return []
    const configured = config.targets?.length
      ? config.targets
      : [{ prefix: '', form: config.form, list: config.list }]
    return configured.flatMap(({ prefix, form, list }) => {
      const entityType = schemaStore.getForm(form)?.entity
      if (!entityType || !schemaStore.inlineCreateFormFor(entityType)) return []
      return [toTarget(prefix, form, list, entityType)]
    })
  })

  function toTarget(
    prefix: string,
    form: string,
    list: string | undefined,
    entityType: string
  ): CaptureTarget {
    const type = schemaStore.entityTypes.get(entityType)
    const config = schemaStore.getForm(form)
    return {
      key: prefix || form,
      prefix,
      label: type?.label || entityType,
      form,
      list,
      entityType,
      textProperty: type && config ? captureTextProperty(type, config) : undefined,
    }
  }

  function formRequest(target: CaptureTarget, text: string, list?: AssignValues) {
    const properties = { ...(list?.properties ?? {}) }
    if (text && target.textProperty) properties[target.textProperty] = text
    return {
      target,
      world: worldParam.value,
      prefill: { properties, relations: assignRelations(list) },
    }
  }

  async function listDefaults(target: CaptureTarget): Promise<AssignValues | undefined> {
    return target.list ? getAssign({ list: target.list }) : undefined
  }

  async function openForm(target: CaptureTarget, text = ''): Promise<void> {
    if (phase.value !== 'idle') return
    phase.value = 'opening'
    const run = ++opening
    const list = await settle(listDefaults(target))
    if (run !== opening) return
    phase.value = 'idle'
    if (list.failed) ui.warning(t('quickEntry.noDefaults'))
    host.onForm(formRequest(target, text, list.value))
  }

  function cancelOpening(): void {
    if (phase.value !== 'opening') return
    opening++
    phase.value = 'idle'
  }

  async function create(target: CaptureTarget, text: string): Promise<void> {
    if (phase.value !== 'idle') return
    if (!text) return openForm(target)
    phase.value = 'saving'
    try {
      await save(target, text)
    } finally {
      phase.value = 'idle'
    }
  }

  async function save(target: CaptureTarget, text: string): Promise<void> {
    const form = schemaStore.getForm(target.form)
    const type = schemaStore.entityTypes.get(target.entityType)
    const world = worldParam.value
    const [list, relations, fields] = await Promise.all([
      settle(listDefaults(target)),
      settle(hasRelationDefaults(form) ? getAssign({ form: target.form }) : undefined),
      settle(form ? propertyDefaults(form) : undefined),
    ])
    const request = { ...formRequest(target, text, list.value), world }
    if (list.failed) ui.warning(t('quickEntry.noDefaults'))
    const complete = !list.failed && !relations.failed && !fields.failed
    if (!complete || !form || !type || !target.textProperty || needsIdOrFaceChoice(type, world)) {
      host.onForm(request)
      return
    }
    const properties = withoutCleared({ ...fields.value, ...request.prefill.properties })
    const peers = {
      ...withoutConditional(form, assignRelations(relations.value)),
      ...request.prefill.relations,
    }
    if (missesRequiredField(form, type, properties, peers)) {
      host.onForm(request)
      return
    }
    let entity: Entity
    try {
      entity = await entitiesStore.create(target.entityType, createBody(properties, peers, world))
    } catch (err) {
      ui.error(getErrorMessage(err, t('quickEntry.failed')))
      host.onForm(request)
      return
    }
    reportWarnings(entity)
    void queryCache.invalidateQueries({ key: entityKeys.list(target.entityType) })
    host.onCreated(entity)
  }

  function needsIdOrFaceChoice(type: EntityType, world: string | undefined): boolean {
    if (type.id_type === 'manual') return true
    if (Object.keys(type.faces ?? {}).length === 0) return false
    return !schemaStore.worlds.get(world || schemaStore.defaultWorld)?.create
  }

  function reportWarnings(entity: Entity): void {
    if (!entity.warnings?.length) return
    const warnings = entity.warnings.map((w) => w.detail || w.code).join('; ')
    ui.warning(t('quickEntry.warnings', { warnings }))
  }

  return {
    targets,
    busy: computed(() => phase.value !== 'idle'),
    saving: computed(() => phase.value === 'saving'),
    create,
    openForm,
    cancelOpening,
  }
}

export type QuickCapture = ReturnType<typeof useQuickCapture>

/** The outcome of a request that may be left out, without throwing. */
async function settle<T>(
  request: Promise<T> | undefined
): Promise<{ value?: T; failed: boolean }> {
  try {
    return { value: await request, failed: false }
  } catch {
    return { failed: true }
  }
}

/**
 * The property defaults of a form's unconditional fields. It rejects when a
 * `$user` default cannot be resolved, so no item is made without its owner.
 */
async function propertyDefaults(form: FormConfig): Promise<Record<string, unknown>> {
  const fields = captureFields(form).filter(
    ({ field, conditions }) =>
      !!field.property && field.default !== undefined && conditions.length === 0
  )
  const user = fields.some(({ field }) => field.default === USER_TOKEN)
    ? (await getMe()).user
    : undefined
  const out: Record<string, unknown> = {}
  for (const { field } of fields) {
    const value = resolveUserToken(field.default, user)
    if (value === undefined) throw new Error('the signed-in user is unknown')
    out[field.property as string] = value
  }
  return out
}

/** Drops the values a list default clears: a new item has nothing to clear. */
function withoutCleared(properties: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(properties).filter(([, v]) => v !== null && v !== undefined && v !== '')
  )
}

/** Drops the relations whose form field a condition can hide. */
function withoutConditional(form: FormConfig, peers: PeersByRelation): PeersByRelation {
  const conditional = new Set(
    captureFields(form)
      .filter(({ conditions }) => conditions.length > 0)
      .map(({ field }) => field.relation)
  )
  return Object.fromEntries(Object.entries(peers).filter(([rel]) => !conditional.has(rel)))
}

function createBody(
  properties: Record<string, unknown>,
  peers: PeersByRelation,
  world: string | undefined
): CreateEntity {
  const body: CreateEntity = { properties }
  if (world) body.world = world
  const relations = Object.entries(peers).map(([rel, data]) => [rel, { data }] as const)
  if (relations.length > 0) body.relations = Object.fromEntries(relations)
  return body
}

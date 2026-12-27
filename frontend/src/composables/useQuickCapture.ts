import { computed, ref } from 'vue'
import { useQueryCache } from '@pinia/colada'
import { getErrorMessage, getMe, getTemplates } from '@/api'
import { getAssign, type AssignValues } from '@/api/assign'
import { ApiError } from '@/api/errors'
import type { MeResponse } from '@/api/me'
import { workspaceReadOnly } from '@/api/workspaceReadOnly'
import { useWorld } from '@/composables/useWorld'
import { t } from '@/i18n'
import { entityKeys } from '@/queries/entities'
import { useEntitiesStore } from '@/stores/entities'
import { useSchemaStore } from '@/stores/schema'
import { useUIStore } from '@/stores/ui'
import type { CreateEntity, Entity, EntityType } from '@/types'
import { assignRelations, type PeersByRelation } from '@/utils/assignRelations'
import {
  captureFields,
  captureTextProperty,
  hasRelationDefaults,
  planCapture,
  type CapturePlan,
} from '@/utils/captureForm'
import { USER_TOKEN } from '@/utils/userToken'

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
  prefill: {
    properties: Record<string, unknown>
    relations: PeersByRelation
    /** The properties the person typed: closing the form asks before losing them. */
    typed: string[]
  }
}

interface QuickCaptureHost {
  /** `notified`: a warning about the item is on screen, so keep it visible. */
  onCreated: (entity: Entity, notified: boolean) => void
  onForm: (request: CaptureFormRequest) => void
}

/**
 * Creates items from one line of text (TKT-912LF9).
 *
 * A host that outlives the palette owns this, so a create that is refused after
 * the palette closed still opens the form with the text. `create` saves only
 * what the untouched form would save plus the text. When that is not certain,
 * or the server refuses, `onForm` gets the text; without a field for it, the
 * text stays in a notice until dismissed. `cancelOpening` drops a form
 * still being prepared; a running create goes on.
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
    const typed = text && target.textProperty ? [target.textProperty] : []
    for (const property of typed) properties[property] = text
    return {
      target,
      world: worldParam.value,
      prefill: { properties, relations: assignRelations(list), typed },
    }
  }

  function showForm(request: CaptureFormRequest, text: string): void {
    if (text && request.prefill.typed.length === 0) {
      ui.showToast('warning', t('quickEntry.textNotUsed', { text }), 0)
    }
    host.onForm(request)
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
    showForm(formRequest(target, text, list.value), text)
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
    const world = worldParam.value
    const list = settle(listDefaults(target))
    const plan = await settle(planFor(target, text, world, list))
    const { value: assigned, failed } = await list
    const request = { ...formRequest(target, text, assigned), world }
    if (failed) ui.warning(t('quickEntry.noDefaults'))
    if (!plan.value) {
      showForm(request, text)
      return
    }
    const { unfilled } = plan.value
    let entity: Entity
    try {
      entity = await entitiesStore.create(target.entityType, createBody(plan.value, world))
    } catch (err) {
      ui.error(createErrorMessage(err))
      showForm(request, text)
      return
    }
    const warned = reportWarnings(entity)
    if (unfilled.length > 0) {
      ui.warning(t('quickEntry.leftEmpty', { fields: relationLabels(target, unfilled) }))
    }
    void queryCache.invalidateQueries({ key: entityKeys.list(target.entityType) })
    host.onCreated(entity, warned || unfilled.length > 0)
  }

  async function planFor(
    target: CaptureTarget,
    text: string,
    world: string | undefined,
    pendingList: Promise<Outcome<AssignValues | undefined>>
  ): Promise<CapturePlan | undefined> {
    const form = schemaStore.getForm(target.form)
    const type = schemaStore.entityTypes.get(target.entityType)
    if (!form || !type || !target.textProperty || needsIdOrFaceChoice(type, world)) return undefined
    const listConfig = target.list ? schemaStore.getList(target.list) : undefined
    const listRelations = listConfig?.assign?.relations ?? {}
    const asksUser =
      hasRelationDefaults(form) ||
      Object.values(listRelations).includes(USER_TOKEN) ||
      captureFields(form).some(({ field }) => field.default === USER_TOKEN)
    const [list, templates, defaults, me] = await Promise.all([
      pendingList,
      getTemplates(target.entityType),
      hasRelationDefaults(form) ? getAssign({ form: target.form }) : undefined,
      asksUser ? getMe() : undefined,
    ])
    if (list.failed) return undefined
    const plan = planCapture(
      {
        form,
        type,
        templates,
        list: list.value,
        listRelations: Object.keys(listRelations),
        defaults: assignRelations(defaults),
        user: me?.user,
      },
      target.textProperty,
      text
    )
    return plan && (plan.unfilled.length === 0 || lacksEntity(me)) ? plan : undefined
  }

  function needsIdOrFaceChoice(type: EntityType, world: string | undefined): boolean {
    if (type.id_type === 'manual') return true
    if (Object.keys(type.faces ?? {}).length === 0) return false
    return !schemaStore.worlds.get(world || schemaStore.defaultWorld)?.create
  }

  function reportWarnings(entity: Entity): boolean {
    if (!entity.warnings?.length) return false
    const warnings = entity.warnings.map((w) => w.detail || w.code).join('; ')
    ui.warning(t('quickEntry.warnings', { warnings }))
    return true
  }

  function relationLabels(target: CaptureTarget, relations: string[]): string {
    const form = schemaStore.getForm(target.form)
    const fields = form ? captureFields(form) : []
    return relations
      .map(
        (relation) =>
          fields.find(({ field }) => field.relation === relation)?.field.label ||
          schemaStore.getRelationType(relation)?.label ||
          relation
      )
      .join(', ')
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

interface Outcome<T> {
  value?: T
  failed: boolean
}

/** The outcome of a request, without throwing. */
async function settle<T>(request: Promise<T>): Promise<Outcome<T>> {
  try {
    return { value: await request, failed: false }
  } catch {
    return { failed: true }
  }
}

/**
 * Whether the signed-in user has no entity, so `$user` means "leave it empty".
 * Only then may an item be saved with a relation default that gave nothing.
 */
function lacksEntity(me: MeResponse | undefined): boolean {
  return !!me && !me.person
}

/** A proxy lost the answer (502, 504); the server may have done the work. */
function isGatewayError(status: number | undefined): boolean {
  return status === 502 || status === 504
}

/** Without an answer the item may exist, so saving again must be a choice. */
function createErrorMessage(err: unknown): string {
  const lost = err instanceof ApiError && (err.kind === 'network' || isGatewayError(err.status))
  if (lost) return t('quickEntry.noAnswer')
  return getErrorMessage(err, t('quickEntry.failed'))
}

function createBody(plan: CapturePlan, world: string | undefined): CreateEntity {
  const body: CreateEntity = { properties: plan.properties }
  if (world) body.world = world
  if (plan.content) body.content = plan.content
  const relations = Object.entries(plan.relations).map(([rel, data]) => [rel, { data }] as const)
  if (relations.length > 0) body.relations = Object.fromEntries(relations)
  return body
}

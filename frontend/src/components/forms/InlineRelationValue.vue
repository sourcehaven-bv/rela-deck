<script setup lang="ts">
/**
 * A relation shown as a field among an entry's properties (TKT-CADCFX):
 * `fields: - relation: <name>` in an entry properties section.
 *
 * Shows the targets' titles. When writable, a menu lists the candidates: on a
 * single-valued relation (`max_outgoing: 1`) picking one re-points the edge in
 * one PATCH; on a multi-valued one each pick adds or removes that edge.
 *
 * With `incoming` the targets are the sources of edges that end at the entity,
 * such as the owner of a task (TKT-1NC0F7). They stay links, and a button beside
 * them opens the menu. A PATCH names such edges by the relation's inverse id.
 */
import { computed, nextTick, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import RlIconButton from 'rela-components/components/common/RlIconButton.vue'
import RlSpinner from 'rela-components/components/common/RlSpinner.vue'
import RlMenu from 'rela-components/components/overlay/RlMenu.vue'
import RlMenuItem from 'rela-components/components/overlay/RlMenuItem.vue'
import RlMenuSeparator from 'rela-components/components/overlay/RlMenuSeparator.vue'
import Badge from '@/components/ui/Badge.vue'
import { listAllEntities } from '@/api'
import { ApiError, getErrorMessage } from '@/api/errors'
import { workspaceReadOnly } from '@/api/workspaceReadOnly'
import { useEntitiesStore, useSchemaStore } from '@/stores'
import type { AutoSaveErrorInfo } from '@/composables/useAutoSave'
import { useWorld } from '@/composables/useWorld'
import { entityDisplayTitle } from '@/utils/entityDisplay'
import { entityTypeForId } from '@/utils/entityIdType'
import { incomingOffer, type IncomingRights } from '@/utils/incomingRelation'
import type { Entity, EntityType, ModernRelationsField } from '@/types'

export interface RelationTarget {
  id: string
  title: string
  /** The target's `style_from` value, an enum value that picks the colour. */
  style?: string
}

const props = defineProps<{
  entityType: string
  entityId: string
  relation: string
  label: string
  targets: RelationTarget[]
  writable: boolean
  /** Enum property of the target whose styles colour each target. */
  styleFrom?: string
  /** Set for an incoming field: what the server lets the reader do. */
  incoming?: IncomingRights
  /** Runs the save, so the host can order its reads against it. */
  runWrite?: <T>(send: () => Promise<T>) => Promise<T>
}>()

const { t } = useI18n()

const emit = defineEmits<{
  /** The edge set changed on the server; the host reloads. */
  changed: []
  error: [message: string, info: AutoSaveErrorInfo]
}>()

const schemaStore = useSchemaStore()
const entitiesStore = useEntitiesStore()
const { worldParam } = useWorld()

const relationDef = computed(() => schemaStore.getRelationType(props.relation))
const single = computed(() => relationDef.value?.max_outgoing === 1)
/** The types at the other end of the relation. */
const targetTypes = computed(
  () => (props.incoming ? relationDef.value?.from : relationDef.value?.to) ?? []
)
/** The target type when the relation has exactly one; links need it. */
const targetType = computed(() =>
  targetTypes.value.length === 1 ? targetTypes.value[0] : undefined
)
/** The name a PATCH uses for the relation. Undefined when it has none. */
const writeName = computed(() => (props.incoming ? relationDef.value?.inverse?.id : props.relation))

// Shown at once after a pick, before the host's reload lands.
const pending = ref<RelationTarget[] | null>(null)
const shown = computed(() => pending.value ?? props.targets)
const selected = computed(() => new Set(shown.value.map((t) => t.id)))
// The host's reload is the confirmed state; drop the optimistic one.
watch(
  () => props.targets,
  () => {
    if (!saving.value) pending.value = null
  }
)

const offer = computed(() =>
  incomingOffer(
    props.incoming ?? { creatable: false, removable: false },
    relationDef.value?.max_incoming,
    shown.value.length
  )
)
const picks = computed(() => offer.value.add || offer.value.replace)
const incomingEditable = computed(
  () =>
    props.writable &&
    !!writeName.value &&
    !workspaceReadOnly.value &&
    (picks.value || offer.value.remove)
)

const candidates = ref<Entity[] | null>(null)
const loading = ref(false)
const saving = ref(false)

async function loadCandidates() {
  if (candidates.value || loading.value) return
  loading.value = true
  try {
    const types = targetTypes.value
    const params = worldParam.value ? { world: worldParam.value } : undefined
    const lists = await Promise.all(types.map((t) => listAllEntities(t, params)))
    candidates.value = lists
      .flatMap((l) => l.data)
      .sort((a, b) => entityDisplayTitle(a).localeCompare(entityDisplayTitle(b)))
  } catch (e) {
    reportError(e)
  } finally {
    loading.value = false
  }
}

function reportError(e: unknown) {
  const info = e instanceof ApiError ? { status: e.status, code: e.code } : {}
  emit('error', getErrorMessage(e), { ...info, channel: 'relations' })
}

function styleOf(c: Entity): string | undefined {
  const v = props.styleFrom ? c.properties[props.styleFrom] : undefined
  return typeof v === 'string' && v !== '' ? v : undefined
}

function typeOf(id: string): string {
  return candidates.value?.find((c) => c.id === id)?.type ?? targetType.value ?? ''
}

/** The type in a target's link, by its id when the relation has several types. */
function linkTypeOf(id: string): string | undefined {
  if (!props.incoming || targetType.value) return targetType.value
  const types = targetTypes.value
    .map((name) => [name, schemaStore.getEntityType(name)] as const)
    .filter((entry): entry is [string, EntityType] => !!entry[1])
  return entityTypeForId(id, types)
}

async function save(next: RelationTarget[], body: ModernRelationsField[string]) {
  const name = writeName.value
  if (saving.value || !name) return
  const before = { pending: pending.value, targets: props.targets }
  pending.value = next
  saving.value = true
  try {
    const send = () =>
      entitiesStore.update(props.entityType, props.entityId, { relations: { [name]: body } })
    await (props.runWrite ? props.runWrite(send) : send())
    emit('changed')
  } catch (e) {
    // why: targets that arrived during the save are newer than what was shown.
    pending.value = props.targets === before.targets ? before.pending : null
    reportError(e)
  } finally {
    saving.value = false
  }
}

function pick(c: Entity) {
  const target = { id: c.id, title: entityDisplayTitle(c), style: styleOf(c) }
  if (single.value) {
    if (selected.value.has(c.id)) return
    // A full linkage replaces the edge set, so the old target goes as the new
    // one comes, in one write.
    void save([target], { data: [{ type: c.type, id: c.id }] })
    return
  }
  if (selected.value.has(c.id)) {
    void save(
      shown.value.filter((t) => t.id !== c.id),
      { remove: [{ type: c.type, id: c.id }] }
    )
  } else {
    void save([...shown.value, target], { add: [{ type: c.type, id: c.id }] })
  }
}

function clear() {
  if (shown.value.length === 0) return
  if (single.value) {
    void save([], { data: [] })
    return
  }
  void save([], { remove: shown.value.map((t) => ({ type: typeOf(t.id), id: t.id })) })
}

/** Candidates that are not linked yet; the linked ones have a remove row. */
const unlinked = computed(() => candidates.value?.filter((c) => !selected.value.has(c.id)) ?? [])

/** Adds `c`, or puts it in the place of the current source in the same write. */
function pickIncoming(c: Entity) {
  const target = { id: c.id, title: entityDisplayTitle(c), style: styleOf(c) }
  const add = [{ type: c.type, id: c.id }]
  if (offer.value.replace) {
    void save([target], { remove: shown.value.map(({ id }) => ({ id })), add })
  } else {
    void save([...shown.value, target], { add })
  }
}

function removeIncoming(target: RelationTarget) {
  void save(
    shown.value.filter(({ id }) => id !== target.id),
    { remove: [{ id: target.id }] }
  )
}

/**
 * Opens the incoming menu once the candidates are there, so focus lands on one
 * of them and not on a remove row. A menu takes focus, so it stays closed when
 * the user has left the button meanwhile. Safari does not focus a button on
 * click, hence the explicit focus.
 */
async function openIncoming(event: Event, openMenu: () => void) {
  if (saving.value || loading.value) return
  const button = event.currentTarget as HTMLElement
  button.focus()
  if (picks.value) await loadCandidates()
  if (document.activeElement !== button) return
  if (candidates.value || offer.value.remove) openMenu()
}

function onIncomingKeydown(event: KeyboardEvent, openMenu: (event: KeyboardEvent) => void) {
  if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
  event.preventDefault()
  void openIncoming(event, () => openMenu(event))
}

// The button goes when nothing is left to do, such as after filling a field the
// reader may not empty, and comes back when that write is refused. Focus that
// was on the field moves on to what is there now.
const root = ref<HTMLElement | null>(null)
watch(incomingEditable, async (editable) => {
  if (!props.incoming || !root.value?.contains(document.activeElement)) return
  await nextTick()
  if (root.value?.contains(document.activeElement)) return
  const links = root.value?.querySelectorAll<HTMLElement>('a') ?? []
  const next = editable ? root.value?.querySelector<HTMLElement>('button') : links[links.length - 1]
  ;(next ?? root.value)?.focus()
})

const shownTitles = computed(
  () => shown.value.map((target) => target.title).join(', ') || t('form.relation.noneLower')
)
/** The trigger's accessible name: the field label and the current targets. */
const triggerLabel = computed(() => `${props.label}: ${shownTitles.value}`)
</script>

<template>
  <div
    ref="root"
    class="inline-relation-value"
    :data-relation="relation"
    :tabindex="incoming ? -1 : undefined"
  >
    <span v-if="shown.length === 0 && (!writable || incoming)" class="inline-relation-empty"
      >—</span
    >
    <template v-if="!writable || incoming">
      <template v-for="(t, i) in shown" :key="t.id">
        <span v-if="i > 0" class="inline-relation-sep">, </span>
        <router-link v-if="linkTypeOf(t.id)" :to="`/entity/${linkTypeOf(t.id)}/${t.id}`">
          <Badge
            v-if="styleFrom && t.style"
            :value="t.style"
            :property="styleFrom"
            :entity-type="linkTypeOf(t.id)"
            :text="t.title"
          />
          <template v-else>{{ t.title }}</template>
        </router-link>
        <span v-else>{{ t.title }}</span>
      </template>
    </template>

    <RlMenu v-if="incomingEditable && incoming" align="start" class="inline-relation-menu">
      <template #trigger="{ toggle, attrs }">
        <RlIconButton
          class="inline-relation-change"
          icon="edit"
          :size="14"
          :label="t('form.relation.changeField', { label, value: shownTitles })"
          :aria-haspopup="attrs['aria-haspopup']"
          :aria-expanded="attrs['aria-expanded']"
          :aria-busy="saving || loading"
          @keydown="(e: KeyboardEvent) => onIncomingKeydown(e, attrs.onKeydown)"
          @click="(e: MouseEvent) => openIncoming(e, toggle)"
        />
        <RlSpinner v-if="loading" :size="14" />
      </template>

      <template v-if="picks">
        <RlMenuItem v-for="c in unlinked" :key="`${c.type}/${c.id}`" @click="pickIncoming(c)">
          <Badge
            v-if="styleFrom"
            :value="styleOf(c) ?? ''"
            :property="styleFrom"
            :entity-type="c.type"
            :text="entityDisplayTitle(c)"
          />
          <template v-else>{{ entityDisplayTitle(c) }}</template>
        </RlMenuItem>
        <RlMenuItem v-if="candidates && unlinked.length === 0" disabled>
          {{ t('form.relation.noMatches') }}
        </RlMenuItem>
      </template>
      <template v-if="offer.remove">
        <RlMenuSeparator v-if="picks" />
        <RlMenuItem v-for="s in shown" :key="s.id" @click="removeIncoming(s)">
          {{ t('form.relation.removeNamed', { title: s.title }) }}
        </RlMenuItem>
      </template>
    </RlMenu>

    <RlMenu v-else-if="writable && !incoming" align="start" class="inline-relation-menu">
      <template #trigger="{ toggle, attrs }">
        <button
          type="button"
          class="inline-relation-trigger"
          v-bind="attrs"
          :aria-label="triggerLabel"
          :disabled="saving"
          @click="
            () => {
              void loadCandidates()
              toggle()
            }
          "
        >
          <span v-if="shown.length === 0" class="inline-relation-empty">—</span>
          <template v-else-if="styleFrom">
            <Badge
              v-for="t in shown"
              :key="t.id"
              :value="t.style ?? ''"
              :property="styleFrom"
              :entity-type="targetType"
              :text="t.title"
            />
          </template>
          <span v-else>{{ shown.map((t) => t.title).join(', ') }}</span>
        </button>
      </template>

      <RlMenuItem v-if="loading || !candidates" disabled>{{ t('common.loading') }}</RlMenuItem>
      <template v-else>
        <RlMenuItem
          v-for="c in candidates"
          :key="`${c.type}/${c.id}`"
          :current="selected.has(c.id)"
          @click="pick(c)"
        >
          <Badge
            v-if="styleFrom"
            :value="styleOf(c) ?? ''"
            :property="styleFrom"
            :entity-type="c.type"
            :text="entityDisplayTitle(c)"
          />
          <template v-else>{{ entityDisplayTitle(c) }}</template>
        </RlMenuItem>
        <template v-if="shown.length > 0">
          <RlMenuSeparator />
          <RlMenuItem @click="clear">{{ t('common.clear') }}</RlMenuItem>
        </template>
      </template>
    </RlMenu>
  </div>
</template>

<style scoped>
.inline-relation-value {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  min-height: 28px;
}

.inline-relation-trigger {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 4px;
  font: inherit;
  color: inherit;
  background: none;
  border: 1px solid transparent;
  border-radius: var(--rl-radius-sm, 4px);
  padding: 2px 6px;
  margin-left: -7px;
  cursor: pointer;
  text-align: left;
}

.inline-relation-trigger:hover,
.inline-relation-trigger:focus-visible {
  border-color: var(--rl-color-border);
}

.inline-relation-value a {
  color: inherit;
  text-decoration: none;
}

.inline-relation-value a:hover,
.inline-relation-value a:focus-visible {
  text-decoration: underline;
}

.inline-relation-change {
  margin-left: var(--rl-space-1);
}

.inline-relation-empty {
  color: var(--rl-color-text-muted);
}
</style>

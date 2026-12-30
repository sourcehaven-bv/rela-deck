<script setup lang="ts">
import { computed, ref, onMounted } from 'vue'
import { useI18n } from 'vue-i18n'
import { onBeforeRouteLeave, onBeforeRouteUpdate } from 'vue-router'
import RlButton from 'rela-components/components/common/RlButton.vue'
import PublicationPreview from './PublicationPreview.vue'
import RlModal from 'rela-components/components/overlay/RlModal.vue'
import RlSwitch from 'rela-components/components/form/RlSwitch.vue'
import RlStatusPill from 'rela-components/components/common/RlStatusPill.vue'
import DeliveryStatus from './DeliveryStatus.vue'
import { usePublicationLinks } from './usePublicationLinks'
import type { PublicationBinding } from '@/types/deck'
import type { Entity } from '@/types'
import {
  destination,
  encodeSelection,
  publicGroups,
  selectedKeys,
  allowed,
  releaseError,
  readFields,
  projectFields,
  type Workflow,
  type Group,
} from './model'
const props = defineProps<{
  binding: PublicationBinding
  flow: Workflow
  approved: Entity
  groups: Group[]
}>()
const { t } = useI18n()
const p = props.binding
const site = destination(props.flow.type, props.flow.id, p)
const { sequence } = site
const number = props.flow.edition(props.approved)
const groups = computed(() => publicGroups(props.groups, p))
const required = new Set(p.fields.filter((f) => f.required).map((f) => f.property))
const missing = computed(() => [...required].some((k) => !proposal.value.some((f) => f.key === k)))
const draft = ref<Entity>()
const live = ref<Entity>()
const selected = ref(new Set<string>())
const dialog = ref<'publish' | 'withdraw' | 'online'>()
const error = ref('')
const loaded = ref(false)
const busy = ref(false)
const saving = ref(false)

const online = computed(() => readFields(live.value, p.payload))
const {
  values: related,
  blocked,
  error: linkError,
  unavailable,
  needsReview,
  refresh: refreshFrozen,
  snapshots,
  tracked,
  previous,
  proposal: linked,
  check,
  initialize,
} = usePublicationLinks(props.flow, p, props.approved, selected, online, refreshLive)
const requiredRefresh = computed(
  () =>
    !refreshFrozen.value &&
    related.value.some(
      (f) =>
        f.mode === 'snapshot' &&
        f.field.requires_review &&
        selected.value.has(f.key) &&
        previous(f.key) != null &&
        previous(f.key) !== f.value
    )
)
const proposal = computed(() => [
  ...projectFields(groups.value, props.approved, selected.value),
  ...linked.value,
])
const changes = computed(() => {
  const before = new Map(online.value.map((f) => [f.key, f]))
  const after = new Map(proposal.value.map((f) => [f.key, f]))
  return [...new Set([...before.keys(), ...after.keys()])].flatMap((key) => {
    const a = before.get(key)
    const b = after.get(key)
    if (a?.value === b?.value && a?.label === b?.label) return []
    return [
      {
        key,
        label: b?.label ?? a?.label,
        state: !a ? t('release.new') : !b ? t('release.removed') : t('release.changed'),
      },
    ]
  })
})
const confirmation = ref('')
function confirmPublication() {
  confirmation.value = JSON.stringify(proposal.value)
  dialog.value = 'publish'
}
const dirty = computed(
  () => changes.value.length > 0 || !live.value || sequence(live.value) !== number
)
const title = computed(() =>
  dialog.value === 'withdraw'
    ? t('release.withdraw')
    : dialog.value === 'online'
      ? t('release.online')
      : t('release.publish')
)
const total = computed(() => groups.value.flatMap((g) => g.fields).length + related.value.length)
async function refreshLive() {
  if (!loaded.value || busy.value) return
  try {
    const [, result] = await Promise.all([check(), site.loadPublication()])
    if (!busy.value) live.value = result.live
  } catch (e) {
    error.value = releaseError(e)
  }
}
async function load() {
  try {
    const [result] = await Promise.all([site.loadPublication(), check()])
    selected.value = selectedKeys(p, result.draft)
    initialize(result.draft)
    readFields(result.live, p.payload)
    draft.value = result.draft
    live.value = result.live
    loaded.value = true
    error.value = ''
  } catch (e) {
    loaded.value = false
    error.value = releaseError(e)
  }
}
let pending = Promise.resolve()
let revision = 0
function toggle(key: string, on: boolean) {
  if (blocked.value || required.has(key)) return
  if (on) selected.value.add(key)
  else selected.value.delete(key)
  saving.value = true
  const ticket = ++revision
  const fields = proposal.value
  pending = pending.then(async () => {
    if (error.value) return
    try {
      draft.value = await site.saveSelection(draft.value, number, fields)
    } catch (e) {
      error.value = releaseError(e)
    } finally {
      if (ticket === revision || error.value) saving.value = false
    }
  })
}
async function settle() {
  await pending
  return !busy.value
}
onBeforeRouteLeave(settle)
onBeforeRouteUpdate(settle)
async function confirm() {
  const action = dialog.value
  if (!action || action === 'online' || busy.value) return
  busy.value = true
  try {
    await pending
    if (error.value) return
    if (action === 'publish') {
      await check()
      if (blocked.value || missing.value || requiredRefresh.value) return
      if (confirmation.value !== JSON.stringify(proposal.value)) throw Error(t('release.stale'))
    }
    if (
      action === 'publish' &&
      (!draft.value ||
        sequence(draft.value) !== number ||
        encodeSelection(p, proposal.value) !== draft.value.properties[p.payload])
    ) {
      draft.value = await site.saveSelection(draft.value, number, proposal.value)
    }
    if (draft.value) await site.publish(action, draft.value, proposal.value, refreshFrozen.value)
    await load()
  } catch (e) {
    error.value = releaseError(e)
  } finally {
    busy.value = false
    dialog.value = undefined
  }
}
onMounted(load)
</script>
<template>
  <div v-if="error" role="alert">
    {{ error }}<RlButton @click="load">{{ t('release.reload') }}</RlButton>
  </div>
  <section v-if="loaded">
    <div class="line">
      <div class="grow publication-heading">
        <h2>{{ t('release.site') }}</h2>
        <div class="muted">
          {{ t('release.summary', { number, count: proposal.length, total }) }}
        </div>
      </div>
      <RlButton v-if="live" icon="globe" @click="dialog = 'online'">{{
        t('release.publishedVersion', { number: sequence(live) })
      }}</RlButton>
      <RlStatusPill v-else color="grey" :label="t('release.offline')" />
      <RlButton
        v-if="live && allowed(draft, p.withdraw)"
        tone="danger"
        :disabled="saving || !!error"
        @click="dialog = 'withdraw'"
        >{{ t('release.withdraw') }}</RlButton
      >
      <RlButton
        variant="primary"
        icon="upload"
        :disabled="
          blocked ||
          missing ||
          requiredRefresh ||
          (!!draft && !allowed(draft, p.publish)) ||
          !dirty ||
          !proposal.length ||
          saving ||
          !!error
        "
        @click="confirmPublication()"
        >{{ dirty ? t('release.publish') : t('release.published') }}</RlButton
      >
    </div>
    <DeliveryStatus v-if="p.delivery" :id="flow.id" :binding="p" :live="live" />
    <p v-if="linkError" role="alert">
      {{ linkError }} <RlButton @click="load">{{ t('release.reload') }}</RlButton>
    </p>
    <p v-else-if="unavailable" class="notice" role="alert">{{ t('release.unavailable') }}</p>
    <p v-else-if="needsReview" class="notice" role="alert">{{ t('release.reapprove') }}</p>
    <section v-if="tracked.length" class="notice" role="status">
      <strong>{{ t('release.outdated') }}</strong>
      <p v-for="f in tracked" :key="f.key">
        {{ f.label }} · {{ f.target }} &nbsp; <del>{{ previous(f.key) }}</del> {{ '→' }}
        <ins>{{ f.value }}</ins>
      </p>
    </section>
    <p v-if="missing" role="alert">{{ t('release.missing') }}</p>
    <p class="notice" role="status">
      {{
        dirty
          ? t('release.delta', { count: changes.length }, changes.length)
          : t('release.delivery')
      }}
    </p>
    <div class="split">
      <div>
        <h3>{{ t('release.visible') }}</h3>
        <section v-for="group in groups" :key="group.heading">
          <div class="caption">{{ group.heading }}</div>
          <div v-for="f in group.fields" :key="f.property" class="line choice">
            <span class="grow">{{ f.label }}</span>
            <RlSwitch
              :disabled="
                blocked ||
                required.has(f.property) ||
                busy ||
                !!error ||
                !String(approved.properties[f.property] ?? '').trim()
              "
              :model-value="selected.has(f.property)"
              :label="f.label"
              label-hidden
              @update:model-value="toggle(f.property, $event)"
            />
          </div>
        </section>
        <section v-if="related.length">
          <h3>{{ t('release.linked') }}</h3>
          <div v-for="f in related" :key="f.key" class="line choice" :title="f.heading">
            <div class="grow">
              {{ f.label }} · {{ f.target }}
              <div class="muted">
                {{
                  f.field.requires_review
                    ? t('release.reviewRequired')
                    : f.mode === 'live'
                      ? t('release.liveMode')
                      : f.mode === 'snapshot'
                        ? t('release.frozenMode')
                        : t('release.trackedMode')
                }}
              </div>
            </div>
            <RlSwitch
              :label="f.label + ' ' + f.target"
              label-hidden
              :model-value="selected.has(f.key)"
              :disabled="!!f.field.required || busy || !!error || blocked || !f.value.trim()"
              @update:model-value="toggle(f.key, $event)"
            />
          </div>
          <RlButton
            v-if="snapshots && !refreshFrozen"
            :disabled="blocked || busy"
            @click="refreshFrozen = true"
            >{{ t('release.refreshFrozen') }}</RlButton
          >
        </section>
      </div>
      <div class="preview">
        <PublicationPreview :title="p.title" :fields="proposal" />
      </div>
    </div>
    <RlModal :open="!!dialog" :title="title" @close="dialog = undefined">
      <p v-if="dialog === 'withdraw'">{{ t('release.removeInfo') }}</p>
      <template v-else-if="dialog === 'online'">
        <p v-for="f in online" :key="f.key">
          <strong>{{ f.label }}</strong><br />{{ f.value }}
        </p>
      </template>
      <template v-else>
        <h3>{{ t('release.summary', { number, count: proposal.length, total }) }}</h3>
        <p v-for="change in changes" :key="change.key">{{ change.state }} · {{ change.label }}</p>
      </template>
      <template v-if="dialog !== 'online'" #actions>
        <RlButton
          variant="primary"
          :tone="dialog === 'withdraw' ? 'danger' : 'default'"
          :loading="busy"
          :pending-label="t('release.working')"
          @click="confirm"
          >{{ title }}</RlButton
        >
        <RlButton :disabled="busy" @click="dialog = undefined">{{ t('release.cancel') }}</RlButton>
      </template>
    </RlModal>
  </section>
</template>
<style scoped>
.split {
  display: grid;
  grid-template-columns: minmax(265px, 2fr) minmax(0, 3fr);
  gap: 32px;
}
.preview {
  position: sticky;
  top: 0;
  align-self: start;
  max-height: calc(100dvh - 196px);
  overflow: auto;
}
.choice {
  padding: 6px 0;
}
.caption {
  margin: 18px 0 4px;
  color: var(--rl-color-text-muted);
  font-size: var(--rl-font-size-sm);
  font-weight: 600;
}
@media (max-width: 740px) {
  .split {
    display: block;
  }
  .preview {
    max-height: none;
  }
}
</style>

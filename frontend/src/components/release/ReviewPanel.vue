<script setup lang="ts">
import { computed, ref, onMounted, onUnmounted } from 'vue'
import { getMe } from '@/api'
import { useI18n } from 'vue-i18n'
import RlButton from 'rela-components/components/common/RlButton.vue'
import RlModal from 'rela-components/components/overlay/RlModal.vue'
import WorkflowSteps from './WorkflowSteps.vue'
import RlIconButton from 'rela-components/components/common/RlIconButton.vue'
import RlStatusPill from 'rela-components/components/common/RlStatusPill.vue'

import RlDateField from 'rela-components/components/form/RlDateField.vue'
import RlSelect from 'rela-components/components/form/RlSelect.vue'
import RlTextarea from 'rela-components/components/form/RlTextarea.vue'
import { useLiveSubscription } from '@/composables/useLiveSubscription'
import { liveListPath, liveEntityPath } from '@/api/live'
import { createEntity, updateEntity, getEntity } from '@/api/entities'
import { addComment, listComments, type Comment } from '@/api/comments'
import type { ReviewBinding, Decision } from '@/types/deck'
import type { Entity } from '@/types'
import { records, allowed, releaseError, type Group, type Workflow } from './model'
import { namedComments, personName, versionComment } from './versionComment'
import VersionComparison from './VersionComparison.vue'
const props = defineProps<{
  flow: Workflow
  current: Entity
  binding: ReviewBinding
  approved: number
  versions: number[]
  groups: Group[]
  editor: boolean
}>()
const emit = defineEmits<{ refresh: []; select: [version: string]; edit: [property: string] }>()
const { t } = useI18n()
const { flow, current } = props
const q = props.binding
const number = flow.edition(current)
const earlier = computed(() => props.versions[0] !== number)
const reported = ref(0)
const finalized = computed(() => props.approved === number || reported.value === number)
const locked = computed(() => earlier.value || finalized.value)
const invites = ref<Entity[]>([])
const people = ref<Entity[]>([])
const comments = ref<Comment[]>([])
const mine = ref<Entity>()
const canFinalize = ref(false)
const canOverride = ref(false)
const warning = ref(false)
const outstanding = computed(() =>
  invites.value.filter((i) => !status(i.properties[q.state])?.positive)
)
const incomplete = computed(() => !invites.value.length || outstanding.value.length > 0)
const decision = ref<Decision>()
const options = computed(() =>
  q.decisions.filter((d) =>
    mine.value?._transitions?.[q.state]?.some((t) => t.to === d.value && t.allowed)
  )
)
const steps = q.steps
const phases = steps.map((step) => step.when)
const stage = computed(() => {
  if (finalized.value) return Math.max(0, phases.indexOf('approved'))
  const decisionStage = steps.findIndex((s) =>
    invites.value.some((i) => 'decision:' + i.properties[q.state] === s.when)
  )
  const phase = invites.value.length ? 'review' : 'created'
  return decisionStage >= 0 ? decisionStage : Math.max(0, phases.indexOf(phase))
})
const requestFilter = {
  ['filter[' + q.record + ']']: flow.id,
  ['filter[' + q.number + ']']: String(number),
}
const available = computed(() =>
  people.value
    .filter(
      (p) =>
        p.properties[q.invitable] !== false &&
        !invites.value.some((i) => i.properties[q.recipient] === p.id)
    )
    .map((p) => ({ label: personName(p, q), value: p.id }))
)
const recipient = ref('')
const deadline = ref('')
const message = ref('')
const active = ref('')
const reply = ref('')
const busy = ref('')
const error = ref('')
const loaded = ref(false)
const canInvite = ref(false)
const address = flow.review
const marker = '[v' + number + '] '
const version = flow.revision(number)
const reference = address + '#' + version
const general = flow.config.versions.number
const now = new Date()
const today = new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10)
let generation = 0
async function refresh() {
  const ticket = ++generation
  try {
    const [requests, users, notes, source, statusRow, identity] = await Promise.all([
      records(q.requests, requestFilter),
      props.editor && !locked.value ? records(q.recipients) : null,
      listComments(flow.type, address),
      locked.value ? null : getEntity(flow.type, address),
      q.status_type && q.status_prefix && !props.editor
        ? records(q.status_type, { only_ids: q.status_prefix + flow.id })
        : null,
      getMe(),
    ])
    const matches = requests.data.filter(
      (r) =>
        r.properties[q.record] === flow.id &&
        r.properties[q.number] === number &&
        (!q.reference || r.properties[q.reference] === reference)
    )
    const request = matches.find(
      (i) => i._actions?.update && i.properties[q.recipient] === identity.user
    )
    const own = request ? await getEntity(q.requests, request.id) : undefined
    const named = await namedComments(
      notes.flatMap((n) => versionComment(n, version, marker)),
      q,
      users?.data
    )
    if (ticket !== generation) return
    if (source && flow.edition(source) !== number) throw Error(t('release.stale'))
    canFinalize.value = !!source && allowed(source, flow.config.versions.approve)
    const override = flow.config.versions.approve_without_review
    canOverride.value = !!override && allowed(source ?? undefined, override)
    reported.value = Number(
      statusRow?.data.find((row) => row.id === q.status_prefix + flow.id)?.properties[
        flow.config.versions.number
      ] ?? 0
    )
    invites.value = matches
    mine.value = own
    people.value = users?.data ?? []
    canInvite.value = !!requests._actions?.create
    if (!available.value.some((p) => p.value === recipient.value))
      recipient.value = available.value[0]?.value ?? ''
    comments.value = named
    if (!loaded.value) error.value = ''
    loaded.value = true
  } catch (e) {
    if (ticket === generation) {
      loaded.value = false
      error.value = releaseError(e)
    }
  }
}
async function run(action: string, task: () => Promise<unknown>) {
  if (busy.value || locked.value) return
  busy.value = action
  error.value = ''
  try {
    await task()
    await refresh()
    emit('refresh')
  } catch (e) {
    error.value = releaseError(e)
  } finally {
    busy.value = ''
  }
}
function invite() {
  const person = available.value.find((p) => p.value === recipient.value)
  if (!person || !deadline.value || locked.value) return
  void run('invite', async () => {
    await createEntity(q.requests, {
      id: q.prefix + flow.id + '-' + number + '-' + person.value,
      relations: { [q.relation]: { data: [{ type: flow.type, id: flow.id }] } },
      properties: {
        [q.record]: flow.id,
        ...(q.record_type ? { [q.record_type]: flow.type } : {}),
        [q.number]: number,
        ...(q.reference ? { [q.reference]: reference } : {}),
        [q.name]: person.label,
        [q.subject]: t('release.version', { number }) + ' · ' + flow.id,
        [q.recipient]: person.value,
        [q.deadline]: deadline.value,
        [q.message]: message.value,
        [q.state]: q.initial,
      },
    })
    message.value = ''
  })
}
function answer(state: string) {
  const request = mine.value
  if (request) return updateEntity(q.requests, request.id, { properties: { [q.state]: state } })
}
function start(key: string, choice?: Decision) {
  decision.value = choice
  active.value = key
  reply.value = ''
}
function comment() {
  const field = active.value
  if (!reply.value.trim()) return
  void run('comment', async () => {
    await addComment(flow.type, address, {
      anchor: q.reference
        ? { kind: 'version', ref: version + '/' + field }
        : { kind: 'property', ref: field },
      body: (q.reference ? '' : marker) + reply.value.trim(),
    })
    if (decision.value) await answer(decision.value.value)
    start('')
  })
}
const headerAction = computed(() => {
  if (!loaded.value || locked.value) return
  if (incomplete.value) return canOverride.value ? 'override' : undefined
  return canFinalize.value ? 'finalize' : undefined
})
defineExpose({ headerAction, busy, requestFinalization: () => finalize() })
function finalize(confirmed = false) {
  if (incomplete.value && !confirmed) {
    warning.value = true
    return
  }
  warning.value = false
  void run('finalize', async () => {
    await refresh()
    const bypass = incomplete.value
    if (bypass !== confirmed) throw Error(t('release.stale'))
    if (!loaded.value || locked.value || (bypass ? !canOverride.value : !canFinalize.value))
      throw Error(t('release.stale'))
    await flow.approve(number, bypass)
  })
}
function status(s: unknown) {
  return q.decisions.find((d) => d.value === s)
}
function retry() {
  loaded.value = false
  void refresh()
}
function notesFor(key: string) {
  return comments.value.filter((c) => c.anchor.ref === key)
}
useLiveSubscription(
  'release-requests',
  () => liveListPath(q.requests, requestFilter),
  () => {
    if (!busy.value) void refresh()
  }
)
if (q.status_type && q.status_prefix && !props.editor) {
  const type = q.status_type
  const id = q.status_prefix + flow.id
  useLiveSubscription(
    'release-status',
    () => liveEntityPath(type, id),
    () => void refresh()
  )
}
onMounted(() => {
  void refresh()
  window.addEventListener('focus', refresh)
})
onUnmounted(() => window.removeEventListener('focus', refresh))
</script>
<template>
  <div v-if="error" role="alert">
    {{ error }}<RlButton @click="retry">{{ t('release.reload') }}</RlButton>
  </div>
  <div v-if="loaded" class="layout">
    <aside>
      <h3 class="line">
        {{ t('release.reviewers')
        }}<RlStatusPill
          :label="
            earlier && !finalized
              ? t('release.earlier')
              : !incomplete && !finalized
                ? t('release.reviewed')
                : (steps[stage]?.label ?? '')
          "
          :color="finalized || !incomplete ? 'green' : 'amber'"
        />
      </h3>
      <p v-if="finalized && incomplete" class="review-notice">{{ t('release.finalizedDirect') }}</p>
      <p v-if="!invites.length && !locked">{{ t('release.empty') }}</p>
      <div v-for="i in invites" :key="i.id" class="person">
        <strong>{{ i.properties[q.name] }} {{ mine?.id === i.id ? t('release.you') : '' }}</strong>
        <div class="line muted">
          <RlStatusPill
            :label="status(i.properties[q.state])?.status ?? t('release.waiting')"
            :color="status(i.properties[q.state])?.positive ? 'green' : 'amber'"
          />{{ String(i.properties[q.deadline]).slice(0, 10).split('-').reverse().join('-') }}
        </div>
        <p v-if="i.properties[q.message] && (editor || mine?.id === i.id)">
          {{ i.properties[q.message] }}
        </p>
      </div>
      <template v-if="!locked">
        <div v-if="options.length" class="line">
          <RlButton
            v-for="d in options"
            :key="d.value"
            :variant="d.positive ? 'primary' : 'secondary'"
            :loading="busy === d.value"
            :pending-label="t('release.working')"
            @click="d.comment ? start(general, d) : run(d.value, async () => answer(d.value))"
            >{{ d.label }}</RlButton
          >
        </div>
        <template v-if="canFinalize || canOverride || canInvite">
          <p v-if="incomplete && (canFinalize || canOverride)" class="review-notice">
            {{ t(canOverride ? 'release.overrideHint' : 'release.awaitApproval') }}
          </p>
          <RlModal
            :open="warning && canOverride && incomplete"
            :title="t('release.overrideTitle', { number })"
            @close="warning = false"
          >
            <p>{{ t(invites.length ? 'release.incompleteApproval' : 'release.noApproval') }}</p>
            <ul v-if="outstanding.length">
              <li v-for="i in outstanding" :key="i.id">
                {{ i.properties[q.name] }} ·
                {{ status(i.properties[q.state])?.status ?? t('release.waiting') }}
              </li>
            </ul>
            <p>{{ t('release.overrideEffect') }}</p>
            <template #actions>
              <RlButton @click="warning = false">{{ t('release.cancel') }}</RlButton>
              <RlButton variant="primary" tone="danger" @click="finalize(true)">{{
                t('release.overrideConfirm')
              }}</RlButton>
            </template>
          </RlModal>
          <form v-if="canInvite && available.length" class="stack" @submit.prevent="invite">
            <h3>{{ t('release.invite') }}</h3>
            <RlSelect v-model="recipient" :label="t('release.who')" :options="available" />
            <RlDateField v-model="deadline" :label="t('release.deadline')" :min="today" required />
            <RlTextarea
              v-model="message"
              :label="t('release.context')"
              :placeholder="t('release.hint')"
            />
            <RlButton
              type="submit"
              icon="send"
              variant="primary"
              :disabled="!deadline || deadline < today || !recipient"
              :loading="busy === 'invite'"
              :pending-label="t('release.working')"
              >{{ t('release.send') }}</RlButton
            >
          </form>
        </template>
      </template>
      <p v-for="note in notesFor(general)" :key="note.id" class="notice">
        {{ note.author }} · {{ note.body }}
      </p>
      <form v-if="active === general && !locked" class="stack" @submit.prevent="comment">
        <RlTextarea v-model="reply" :label="t('release.question')" />
        <div class="line">
          <RlButton
            type="submit"
            variant="primary"
            :disabled="!reply.trim()"
            :loading="busy === 'comment'"
            :pending-label="t('release.working')"
            >{{ t('release.post') }}</RlButton><RlButton @click="start('')">{{
            t('release.cancel')
          }}</RlButton>
        </div>
      </form>
    </aside>
    <article>
      <WorkflowSteps :steps="steps" :stage="stage" :finalized="finalized" :reviewed="!incomplete" />
      <VersionComparison
        :current="current"
        :flow="flow"
        :versions="versions"
        :groups="groups"
        :editor="editor"
        @edit="emit('edit', $event)"
        @select="emit('select', $event)"
      >
        <template #actions="{ field: f }"
          ><RlIconButton
            v-if="!locked && (editor || mine) && (q.reference || !f.property.includes('/'))"
            icon="message"
            :label="t('release.react', { field: f.label })"
            @click="start(f.property)"
          />
        </template>
        <template #discussion="{ field: f }"
          ><p v-for="note in notesFor(f.property)" :key="note.id" class="notice">
            {{ note.author }} · {{ note.body }}
          </p>
          <form v-if="active === f.property && !locked" class="stack" @submit.prevent="comment">
            <RlTextarea v-model="reply" :label="t('release.note')" />
            <div class="line">
              <RlButton
                type="submit"
                variant="primary"
                :disabled="!reply.trim()"
                :loading="busy === 'comment'"
                :pending-label="t('release.working')"
                >{{ t('release.post') }}</RlButton><RlButton @click="start('')">{{
                t('release.cancel')
              }}</RlButton>
            </div>
          </form></template
        >
      </VersionComparison>
    </article>
  </div>
</template>
<style scoped>
.review-notice {
  margin: var(--space-sm) 0;
  font-size: var(--rl-font-size-sm);
}
aside form.stack {
  margin-top: var(--space-lg);
}
aside {
  grid-column: 2;
  grid-row: 1;
  border: 1px solid var(--rl-color-border);
  border-radius: var(--rl-radius-lg);
  padding: var(--space-lg);
  position: sticky;
  top: 12px;
  max-height: calc(100dvh - 192px);
  overflow: auto;
}
.person {
  padding: 12px 0;
  border-bottom: 1px solid var(--rl-color-border);
  margin-bottom: 12px;
}
.person .line,
.actions {
  margin-top: 8px;
}
.person p,
.muted {
  margin-top: var(--space-sm);
}
form {
  margin-top: var(--space-md);
}
@media (max-width: 900px) {
  aside {
    position: static;
    order: 1;
    max-height: none;
  }
}
</style>

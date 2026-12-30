<script setup lang="ts">
import { formRules, withDefaults, shown, mandatory, missing, matches } from '@/utils/fieldRules'
import DraftNotes from './DraftNotes.vue'
import { useDraftNotes } from './useDraftNotes'
import { nextTick, computed, ref, watch, onMounted, onUnmounted } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, onBeforeRouteLeave, onBeforeRouteUpdate } from 'vue-router'
import RlButton from 'rela-components/components/common/RlButton.vue'
import RlSidebarNavItem from 'rela-components/components/layout/RlSidebarNavItem.vue'
import RlSelect from 'rela-components/components/form/RlSelect.vue'
import RlTextField from 'rela-components/components/form/RlTextField.vue'
import VersionHeading from './VersionHeading.vue'
import { useSchemaStore } from '@/stores'
import { useLiveSubscription } from '@/composables/useLiveSubscription'
import { liveEntityPath } from '@/api/live'
import { fetchView } from '@/api/views'
import type { Release } from '@/types/deck'
import { useSectionAutoSave } from '@/composables/useSectionAutoSave'
import { isFieldWritable } from '@/utils/affordances'
import type { Entity, SidebarPageTab } from '@/types'
import PageHeaderContent from '@/components/common/PageHeaderContent'
import FieldRenderer from '@/components/forms/FieldRenderer.vue'
import AutoSaveIndicator from '@/components/forms/AutoSaveIndicator.vue'
import { groupsFrom, allowed, releaseError, workflow, type Group } from './model'
import RelationPicker from '@/components/forms/RelationPicker.vue'
import { updateEntity } from '@/api/entities'
import type { EditorRelation } from '@/types/deck'
import { bindings } from './dependencies'
import VersionComparison from './VersionComparison.vue'
import ReviewPanel from './ReviewPanel.vue'
import PublicationPanel from './PublicationPanel.vue'

import { useSnapshot } from './useSnapshot'
const props = defineProps<{
  config: Release
  anchor: Entity
  tab: SidebarPageTab
  tabs: SidebarPageTab[]
}>()
const emit = defineEmits<{ navigate: [id: string, field?: string] }>()
const { t } = useI18n()
const store = useSchemaStore()
const route = useRoute()
const flow = workflow(props.anchor.type, props.anchor.id, props.config)
const groups = ref<Group[]>([])
const group = ref(0)
const reviewPanel = ref<InstanceType<typeof ReviewPanel>>()
const linking = ref(false)
function sectionLinks(index: number) {
  const section = groups.value[index]?.heading
  const configured = props.config.editor_relations ?? []
  return [
    ...configured.filter((l) => l.section === section),
    ...bindings(props.config)
      .filter((l) => index === 0 && !configured.some((c) => c.relation === l.relation))
      .map((l) => ({ ...l, section: section ?? '' })),
  ]
}
const relations = computed(() =>
  sectionLinks(group.value).filter(
    (l) => shown(rules[l.relation], formData.value) || linked.value[l.relation]?.length
  )
)
const linked = ref(props.anchor.relations ?? {})
watch(
  () => props.anchor.relations,
  (value) => {
    linked.value = value ?? {}
  }
)
async function saveLinks(link: EditorRelation, next: string[]) {
  if (!editor.value || saving.value || linking.value) return
  const previous = linked.value[link.relation] ?? []
  const add = next.filter((id) => !previous.includes(id)).map((id) => ({ id, type: link.target }))
  const remove = previous.filter((id) => !next.includes(id)).map((id) => ({ id }))
  if (!add.length && !remove.length) return
  linking.value = true
  try {
    const row = await updateEntity(flow.type, flow.draft, {
      relations: { [link.relation]: { add, remove } },
    })
    linked.value = row.relations ?? {}
    error.value = ''
  } catch (e) {
    error.value = releaseError(e)
  } finally {
    linking.value = false
  }
}
const versions = ref<number[]>([])
const selected = ref('')
const error = ref('')
const saving = ref(false)
const loaded = ref(false)

const approved = ref<Entity>()
const editing = computed(() => props.tab.id === props.config.editor)
const { byField, sectionStatus } = useDraftNotes(flow, versions, editing)
const focused = computed(() => (typeof route.query.field === 'string' ? route.query.field : ''))
const form = ref<HTMLElement>()
function edit(property: string) {
  if (editor.value && props.config.editor) emit('navigate', props.config.editor, property)
}
watch(
  [editing, focused, loaded],
  async ([open, field, ready]) => {
    if (!open || !field || !ready) return
    const i = groups.value.findIndex(
      (g, index) =>
        g.fields.some((f) => f.property === field) ||
        sectionLinks(index).some((l) => l.relation === field)
    )
    if (i < 0) return
    group.value = i
    await nextTick()
    const block = Array.from(
      form.value?.querySelectorAll<HTMLElement>('[data-property]') ?? []
    ).find((node) => node.dataset.property === field)
    block
      ?.querySelector<HTMLElement>(
        'input:not([type=hidden]), textarea, select, [contenteditable=true],button'
      )
      ?.focus({ preventScroll: true })
    block?.scrollIntoView({ block: 'center' })
  },
  { flush: 'post' }
)
const historyTab = computed(() => props.tab.id === props.config.versions.tab)
const reviewing = computed(() => historyTab.value || props.tab.id === props.config.review?.tab)
const destination = computed(() => props.config.publications?.[props.tab.id])
const editor = computed(
  () =>
    props.anchor._actions?.update === true && props.tabs.some((t) => t.id === props.config.editor)
)
const canCreate = computed(() => allowed(props.anchor, props.config.versions.snapshot))
const fields = computed(() =>
  groups.value.flatMap((g) =>
    g.fields.map((f) => ({ ...f, verdict: props.anchor._fields?.[f.property] }))
  )
)
const rules = formRules(
  props.config.rules,
  props.config.form ? store.getForm(props.config.form) : undefined
)
const attempted = ref(false)
const def = (key: string) => {
  const property = store.getEntityType(flow.type)?.properties?.[key]
  return property && mandatory(rules[key], formData.value)
    ? { ...property, required: true }
    : property
}
const {
  formData: draftData,
  updateField,
  autoSave,
} = useSectionAutoSave({
  entityType: flow.type,
  entityId: flow.draft,
  initialValues: () => props.anchor.properties,
  initialVersions: props.anchor._versions,
  fields: () => fields.value,
  onPropertyApplied: () => {
    if (!autoSave.lastError.value) error.value = ''
  },
  onError: (msg) => {
    error.value = msg
  },
})
const formData = computed(() => withDefaults(rules, draftData, linked.value))
const inactiveTarget = computed(() =>
  groups.value[group.value]?.fields.find(
    (f) => f.property === focused.value && !shown(rules[f.property], formData.value)
  )
)
const shownFields = computed(
  () =>
    groups.value[group.value]?.fields.filter((f) => shown(rules[f.property], formData.value)) ?? []
)
const notices = computed(() =>
  (props.config.notices ?? []).filter(
    (n) => n.section === groups.value[group.value]?.heading && matches(n.when, formData.value)
  )
)
const issues = computed(() => {
  const map = new Map<string, string>()
  for (const [key, rule] of Object.entries(rules)) {
    const value = linked.value[key] ?? formData.value[key]
    if (missing(rule, formData.value, value))
      map.set(key, t(rule.cells ? 'release.rowRequired' : 'release.required'))
    if (linked.value[key]?.length && !shown(rule, formData.value))
      map.set(key, t('release.unlinkFirst'))
  }
  return map
})
function invalid(i: number) {
  return (
    groups.value[i].fields.some((f) => issues.value.has(f.property)) ||
    sectionLinks(i).some((l) => issues.value.has(l.relation))
  )
}
async function flush() {
  const result = await autoSave.commitImmediately()
  if (!result.settled || result.error) {
    error.value = result.error || t('release.wait')
    return false
  }
  return true
}
onBeforeRouteLeave(flush)
onBeforeRouteUpdate(flush)
let generation = 0
async function refresh() {
  const ticket = ++generation
  try {
    if (!store.historyEnabled) throw Error(t('release.history'))
    const [view, history, latest] = await Promise.all([
      fetchView(flow.type, flow.id, editor.value ? undefined : props.config.versions.review_world),
      flow.history(),
      editor.value || !props.config.versions.review_world ? flow.approved() : undefined,
    ])
    if (ticket !== generation) return
    groups.value = groupsFrom(view.sections)
    versions.value = history
    approved.value = latest
    if (!history.includes(Number(selected.value))) {
      const n = Number(route.query.version)
      selected.value = String(history.includes(n) ? n : (history[0] ?? ''))
    }
    loaded.value = true
    error.value = ''
  } catch (e) {
    if (ticket === generation) {
      loaded.value = false
      versions.value = []
      groups.value = []
      error.value = releaseError(e)
    }
  }
}
async function create() {
  if (linking.value || saving.value || !editor.value || !canCreate.value) return
  saving.value = true
  try {
    if (!(await flush())) return
    attempted.value = true
    const index = groups.value.findIndex((_, i) => invalid(i))
    if (index >= 0) {
      group.value = index
      await nextTick()
      form.value?.querySelector('[role=alert],.invalid-field')?.scrollIntoView({ block: 'center' })
      return
    }
    const next = (versions.value[0] ?? 0) + 1
    await flow.snapshot(next)
    await refresh()
    selected.value = String(next)
    const tab = props.config.review?.tab
    if (tab && props.tabs.some((t) => t.id === tab)) emit('navigate', tab)
  } catch (e) {
    error.value = releaseError(e)
  } finally {
    saving.value = false
  }
}
watch(
  () => route.query.version,
  (value) => {
    if (versions.value.includes(Number(value))) selected.value = String(value)
  }
)
const { row: current, error: snapshotError } = useSnapshot(flow, () =>
  reviewing.value ? Number(selected.value) : 0
)
watch(() => props.tab.id, refresh, { immediate: true })
useLiveSubscription(
  'release-versions',
  () => liveEntityPath(flow.type, flow.review),
  () => {
    if (!saving.value) void refresh()
  }
)
onMounted(() => window.addEventListener('focus', refresh))
onUnmounted(() => window.removeEventListener('focus', refresh))
</script>
<template>
  <PageHeaderContent :title="anchor._title || anchor.id">
    <template #actions>
      <AutoSaveIndicator
        v-if="editing"
        :status="autoSave.status.value"
        :error="autoSave.lastError.value"
      />
      <RlButton
        v-if="editing && loaded && editor && canCreate"
        variant="primary"
        icon="file-add"
        :loading="saving"
        :disabled="linking"
        :pending-label="t('release.creating')"
        @click="create"
        >{{ t('release.create') }}</RlButton
      >
      <RlButton
        v-if="reviewing && !historyTab && reviewPanel?.headerAction"
        :variant="reviewPanel.headerAction === 'finalize' ? 'primary' : 'secondary'"
        :loading="reviewPanel.busy === 'finalize'"
        :disabled="!!reviewPanel.busy"
        :pending-label="t('release.working')"
        @click="reviewPanel?.requestFinalization()"
        >{{
          t(reviewPanel.headerAction === 'finalize' ? 'release.finalize' : 'release.changeStatus')
        }}</RlButton
      >
    </template>
  </PageHeaderContent>
  <div class="release">
    <div v-if="error" role="alert">
      {{ error }} <RlButton @click="refresh">{{ t('release.reload') }}</RlButton>
    </div>
    <template v-if="loaded">
      <div v-if="editing && groups[group]" class="layout">
        <section ref="form" class="stack">
          <div class="mobile-section">
            <RlSelect
              :label="t('release.parts')"
              :model-value="String(group)"
              :options="
                groups.map((g, i) => ({
                  label: g.heading + (attempted && invalid(i) ? ' *' : ''),
                  value: String(i),
                }))
              "
              @update:model-value="group = Number($event)"
            />
          </div>
          <h2>{{ groups[group].heading }}</h2>
          <template v-if="inactiveTarget">
            <p role="status">{{ t('release.inactiveTarget', { field: inactiveTarget.label }) }}</p>
            <DraftNotes :notes="byField.get(inactiveTarget.property)" expanded />
          </template>
          <RlTextField
            v-if="!group"
            :label="t('release.number')"
            :model-value="anchor.id"
            readonly
          />
          <div
            v-for="f in shownFields"
            :key="f.property"
            :data-property="f.property"
            :class="{ 'invalid-field': attempted && issues.has(f.property) }"
          >
            <FieldRenderer
              :field="f"
              :property-def="def(f.property)"
              :value="formData[f.property]"
              :cell-rules="rules[f.property]?.cells"
              :error="
                autoSave.fieldErrors.value[f.property] ||
                (attempted ? issues.get(f.property) : undefined)
              "
              :readonly="
                !editor ||
                saving ||
                f.render !== 'input' ||
                !isFieldWritable(anchor._fields?.[f.property])
              "
              @update="updateField(f.property, $event, def(f.property))"
            />
            <DraftNotes :notes="byField.get(f.property)" :expanded="focused === f.property" />
          </div>
          <template v-if="editor">
            <div v-for="l in relations" :key="l.relation" :data-property="l.relation">
              <RelationPicker
                :field="{
                  relation: l.relation,
                  label: l.label + (mandatory(rules[l.relation], formData) ? ' *' : ''),
                }"
                :entity-type="flow.type"
                :entity-id="flow.draft"
                :value="linked[l.relation] ?? []"
                :verdict="
                  saving || linking
                    ? { creatable: false, removable: false }
                    : anchor._relations?.[l.relation]
                "
                :candidate-filter="
                  (row) =>
                    row.type === l.target &&
                    row._world?.face === l.face &&
                    (!l.available || row.properties[l.available] === true)
                "
                @update="saveLinks(l, $event)"
              />
              <p
                v-if="(attempted || !shown(rules[l.relation], formData)) && issues.has(l.relation)"
                role="alert"
              >
                {{ issues.get(l.relation) }}
              </p>
              <DraftNotes :notes="byField.get(l.relation)" :expanded="focused === l.relation" />
            </div>
          </template>
          <p v-for="n in notices" :key="n.text" role="status" class="notice">{{ n.text }}</p>
          <div class="line">
            <RlButton v-if="group" icon="arrow-left" @click="group--">{{
              t('release.previous')
            }}</RlButton><span class="grow" /><RlButton
              v-if="groups[group + 1]"
              icon="arrow-right"
              variant="secondary"
              @click="group++"
              >{{ groups[group + 1]?.heading }}</RlButton
            >
          </div>
        </section>
        <nav>
          <h3>{{ t('release.parts') }}</h3>
          <RlSidebarNavItem
            v-for="(g, i) in groups"
            :key="i"
            :item="{
              id: String(i),
              label: g.heading,
              status:
                attempted && invalid(i)
                  ? { tone: 'error', label: t('release.required') }
                  : sectionStatus(
                      g,
                      sectionLinks(i).map((l) => l.relation)
                    ),
            }"
            :active-id="String(group)"
            @select="group = i"
          />
        </nav>
      </div>
      <template v-else-if="reviewing">
        <VersionHeading
          v-if="!current && versions.length"
          v-model="selected"
          :versions="versions"
        />
        <p v-if="snapshotError" role="alert">{{ snapshotError }}</p>
        <VersionComparison
          v-if="current && historyTab"
          :key="selected"
          :current="current"
          :flow="flow"
          :versions="versions"
          :groups="groups"
          :editor="editor"
          @edit="edit"
          @select="selected = $event"
        />
        <ReviewPanel
          v-else-if="current && config.review"
          ref="reviewPanel"
          :key="selected"
          :binding="config.review"
          :approved="flow.edition(approved)"
          :flow="flow"
          :current="current"
          :versions="versions"
          :groups="groups"
          :editor="editor"
          @select="selected = $event"
          @edit="edit"
          @refresh="refresh"
        />
        <p v-else-if="!versions.length">{{ t('release.noVersion') }}</p>
      </template>
      <template v-else>
        <PublicationPanel
          v-if="approved && destination"
          :key="tab.id + flow.edition(approved)"
          :binding="destination"
          :flow="flow"
          :approved="approved"
          :groups="groups"
        />
        <p v-else>{{ t('release.noApproved') }}</p>
      </template>
    </template>
  </div>
</template>
<style scoped src="./ReleasePage.css"></style>

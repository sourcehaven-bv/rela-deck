<script setup lang="ts">
import { formRules, withDefaults, shown, applicableValue } from '@/utils/fieldRules'
import { computed, ref, watch } from 'vue'
import { useSchemaStore } from '@/stores/schema'
import { useI18n } from 'vue-i18n'
import RlSelect from 'rela-components/components/form/RlSelect.vue'
import RlIconButton from 'rela-components/components/common/RlIconButton.vue'
import RlButton from 'rela-components/components/common/RlButton.vue'
import RlRenderedDiff from 'rela-components/components/doc/RlRenderedDiff.vue'
import type { Entity } from '@/types'
import { readFields, reviewLinks, type Group, type Workflow } from './model'
import { useSnapshot } from './useSnapshot'
import VersionHeading from './VersionHeading.vue'
const emit = defineEmits<{ select: [version: string]; edit: [property: string] }>()
const props = defineProps<{
  editor: boolean
  flow: Workflow
  current: Entity
  groups: Group[]
  versions: number[]
}>()
const { t } = useI18n()
const { flow, current } = props
const number = flow.edition(current)
const comparison = ref(String(props.versions.find((v) => v < number) ?? 'none'))
const choices = computed(() => [
  { label: t('release.noCompare'), value: 'none' },
  ...props.versions
    .filter((v) => v !== number)
    .map((v) => ({ label: t('release.compare', { number: v }), value: String(v) })),
])
const {
  row: other,
  error: compareError,
  loading: comparing,
} = useSnapshot(flow, () => Number(comparison.value))
function display(value: unknown): unknown {
  if (typeof value === 'boolean') return t(value ? 'release.yes' : 'release.no')
  if (!Array.isArray(value)) return value
  return value
    .map((row, i) => {
      if (!row || typeof row !== 'object') return String(row)
      return (
        i +
        1 +
        '. ' +
        Object.entries(row)
          .filter(([k]) => k !== 'key')
          .map(([k, v]) => k.replace(/_/g, ' ') + ': ' + display(v))
          .join(' · ')
      )
    })
    .join('\n')
}
const store = useSchemaStore()
const rules = formRules(
  flow.config.rules,
  flow.config.form ? store.getForm(flow.config.form) : undefined
)
function answers(row?: Entity) {
  const key = flow.config.versions.dependencies
  const links = key ? readFields(row, key).map((f) => [f.key.split('/')[0], [f.key]]) : []
  return withDefaults(rules, row?.properties ?? {}, Object.fromEntries(links))
}
const active = computed(() => answers(current))
const previous = computed(() => answers(other.value))
const fields = computed(() => [
  ...props.groups.map((g) => ({
    ...g,
    fields: g.fields
      .filter((f) => shown(rules[f.property], active.value))
      .map((f) => {
        const value = display(applicableValue(rules[f.property], active.value, f.property))
        const before = display(
          other.value ? applicableValue(rules[f.property], previous.value, f.property) : undefined
        )
        return { ...f, value, before, changed: !!other.value && value !== before }
      }),
  })),
  ...reviewLinks(flow.config, current, other.value),
])
const count = computed(() =>
  fields.value.reduce((n, g) => n + g.fields.filter((f) => f.changed).length, 0)
)
const changesOnly = ref(count.value > 0)
watch(other, () => {
  changesOnly.value = count.value > 0
})
const visible = computed(() =>
  fields.value
    .map((g) => ({ ...g, fields: g.fields.filter((f) => !changesOnly.value || f.changed) }))
    .filter((g) => g.fields.length)
)
</script>
<template>
  <article>
    <div class="line">
      <VersionHeading
        :model-value="String(number)"
        :versions="versions"
        @update:model-value="emit('select', $event)"
      />
      <div class="line">
        <RlSelect
          v-model="comparison"
          label-hidden
          :label="t('release.baseline')"
          :options="choices"
          size="sm"
        />
        <RlButton
          v-if="other"
          :disabled="!count"
          size="sm"
          :variant="changesOnly ? 'primary' : 'secondary'"
          @click="changesOnly = !changesOnly"
          >{{ changesOnly ? t('release.all') : t('release.changes', { count }, count) }}</RlButton
        >
      </div>
    </div>
    <p v-if="compareError" role="alert">{{ compareError }}</p>
    <p v-if="changesOnly" class="muted">{{ t('release.changes', { count }, count) }}</p>
    <section v-for="g in comparing ? [] : visible" :key="g.heading">
      <h3>{{ g.heading }}</h3>
      <div v-for="f in g.fields" :key="f.property" class="entry">
        <div class="line">
          <strong class="grow">{{ f.label }}</strong>
          <RlIconButton
            v-if="editor"
            icon="edit"
            :label="t('release.openField', { field: f.label })"
            @click="emit('edit', f.property.split('/')[0])"
          />
          <slot name="actions" :field="f" />
        </div>
        <RlRenderedDiff
          v-if="f.changed"
          compact
          :before="String(f.before ?? '')"
          :after="String(f.value ?? '')"
        />
        <div v-else class="value">{{ f.value ?? '—' }}</div>
        <slot name="discussion" :field="f" />
      </div>
    </section>
  </article>
</template>
<style scoped>
.value {
  white-space: pre-line;
}
article section h3 {
  margin: 24px 0 4px;
  color: var(--rl-color-accent);
}
.entry {
  padding: 10px 0;
  border-bottom: 1px solid var(--rl-color-border);
}
.entry :deep(.rl-rd) {
  margin-top: var(--space-sm);
  overflow-wrap: anywhere;
  overflow-x: auto;
}
</style>

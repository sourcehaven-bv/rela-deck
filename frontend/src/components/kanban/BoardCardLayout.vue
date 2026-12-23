<script setup lang="ts">
/**
 * The fields of a board card as labeled rows with a footer, for a board with
 * `ui.deck.boards.<id>.card_footer`.
 *
 * The footer shows the fields that setting names: the person at the left, and
 * the counts and other values at the right, in the order of the setting.
 * Every other field is a row. The caller leaves out empty fields, so an empty
 * row or footer part does not show.
 */
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { GitBranch, MessageSquareText } from 'lucide-vue-next'
import RlAvatar from 'rela-components/components/data/RlAvatar.vue'
import RlBusyIndicator from 'rela-components/components/feedback/RlBusyIndicator.vue'
import type { ResolvedCardField } from '@/components/common/CardFieldList.vue'
import MarkerTag from '@/components/common/MarkerTag.vue'
import CardCount from './CardCount.vue'
import { useSchemaStore } from '@/stores/schema'
import { useUIStore } from '@/stores/ui'
import { cardFieldLabel, cardFieldLabelShown, cardFieldName } from '@/types/config'
import { formatShortDate } from '@/utils/format'
import { personPhotoUrl } from '@/utils/personPhoto'

/** Avatars shown for one field; the names of all people are written out. */
const MAX_AVATARS = 3

const props = defineProps<{
  fields: ResolvedCardField[]
  /** The type of the card's entity. */
  entityType: string
  /** Names of the fields in the footer; the server checked them. */
  footer: string[]
  /** The file property with the person's photo. */
  avatar?: string
}>()

const { t } = useI18n()
const schemaStore = useSchemaStore()
const uiStore = useUIStore()

const rows = computed(() =>
  props.fields.filter((f) => !props.footer.includes(cardFieldName(f.field)))
)
const footerFields = computed(() =>
  props.footer.flatMap((name) => props.fields.filter((f) => cardFieldName(f.field) === name))
)
const person = computed(() => footerFields.value.find((f) => f.targets))
const details = computed(() => footerFields.value.filter((f) => !f.targets))

const avatars = computed(() =>
  (person.value?.targets ?? []).slice(0, MAX_AVATARS).map((target) => ({
    id: target.id,
    name: target.title,
    src: personPhotoUrl(
      target.entity,
      props.avatar,
      schemaStore.getEntityType(target.entity?.type ?? '')
    ),
  }))
)

function label({ field }: ResolvedCardField): string {
  if (field.comments && !field.label) return t('kanban.comments')
  return cardFieldLabel(field, (relation) => schemaStore.getRelationType(relation)?.label)
}

function countName(resolved: ResolvedCardField): string {
  const n = resolved.count?.value ?? 0
  if (resolved.field.comments && !resolved.field.label) return t('kanban.commentCount', { n }, n)
  return t('kanban.relatedCount', { n, label: label(resolved) })
}

function countIcon({ field }: ResolvedCardField) {
  return field.comments ? MessageSquareText : GitBranch
}

/** The short form of a date field; undefined for any other field. */
function shortDate({ field, modelValue }: ResolvedCardField): string | undefined {
  const type = schemaStore.getEntityType(props.entityType)?.properties[field.property ?? '']?.type
  if ((type !== 'date' && type !== 'datetime') || typeof modelValue !== 'string') return undefined
  return formatShortDate(modelValue, uiStore.effectiveTimezone) ?? undefined
}
</script>

<template>
  <div class="card-layout">
    <div v-for="(row, i) in rows" :key="`${cardFieldName(row.field)}:${i}`" class="card-row">
      <span v-if="cardFieldLabelShown(row.field)" class="card-row__label">{{ label(row) }}</span>
      <RlBusyIndicator v-if="row.busy" class="card-row__value" :entries="row.busy" />
      <CardCount
        v-else-if="row.count"
        class="card-row__value"
        :value="row.count.value"
        :icon="countIcon(row)"
        :name="countName(row)"
      />
      <span v-else-if="row.targets" class="card-row__value">
        <MarkerTag
          v-for="(target, n) in row.targets"
          :key="`${target.id}:${n}`"
          :entity="target.entity"
          :text="target.title"
        />
      </span>
      <span v-else-if="row.values?.some((v) => v.component)" class="card-row__value">
        <template v-for="value in row.values" :key="value.key">
          <component
            :is="value.component"
            v-if="value.component"
            :model-value="value.modelValue"
            mode="display"
            :property-name="value.propertyName"
            :entity-type="value.entityType"
          />
          <span v-else>{{ value.text }}</span>
        </template>
      </span>
      <component
        :is="row.component"
        v-else-if="row.component"
        class="card-row__value"
        :model-value="row.modelValue"
        mode="display"
        :property-name="row.propertyName"
        :entity-type="entityType"
      />
      <span v-else class="card-row__value card-row__text">{{ row.text }}</span>
    </div>

    <div v-if="footerFields.length" class="card-footer">
      <span v-if="person" class="card-person" :title="person.text">
        <RlAvatar
          v-for="(a, i) in avatars"
          :key="`${a.id}:${i}`"
          :name="a.name"
          :src="a.src"
          size="sm"
          decorative
        />
        <span class="card-person__name">{{ person.text }}</span>
      </span>
      <span v-if="details.length" class="card-details">
        <template v-for="detail in details" :key="cardFieldName(detail.field)">
          <CardCount
            v-if="detail.count"
            :value="detail.count.value"
            :icon="countIcon(detail)"
            :name="countName(detail)"
          />
          <span
            v-else-if="shortDate(detail)"
            class="card-date"
            :title="`${label(detail)}: ${detail.text}`"
          >
            <span aria-hidden="true">{{ shortDate(detail) }}</span>
            <span class="rl-visually-hidden">{{ label(detail) }}: {{ detail.text }}</span>
          </span>
          <component
            :is="detail.component"
            v-else-if="detail.component"
            :model-value="detail.modelValue"
            mode="display"
            :property-name="detail.propertyName"
            :entity-type="entityType"
          />
          <span v-else>{{ detail.text }}</span>
        </template>
      </span>
    </div>
  </div>
</template>

<style scoped>
.card-layout {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
  font-size: var(--font-size-sm);
  color: var(--rl-color-text);
}

.card-row {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: var(--space-sm);
  min-width: 0;
}

.card-row__label {
  flex: none;
  max-width: 50%;
  overflow-wrap: anywhere;
}

.card-row__value {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 4px;
  min-width: 0;
  margin-left: auto;
}

.card-row__text {
  text-align: right;
  overflow-wrap: anywhere;
}

.card-footer {
  display: flex;
  align-items: center;
  gap: var(--space-sm);
  min-width: 0;
}

.card-person {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}

.card-person__name {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.card-details {
  display: flex;
  flex: none;
  align-items: center;
  gap: 12px;
  max-width: 75%;
  margin-left: auto;
}

.card-date {
  white-space: nowrap;
}
</style>

<script setup lang="ts">
/**
 * A dashboard's table card shown as a checklist (`ui.deck.checklists:`): per
 * row a checkbox, the title as a link and one date. See useChecklist for what
 * a tick writes.
 */
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import RlCheckbox from 'rela-components/components/form/RlCheckbox.vue'
import { useChecklist } from '@/composables/useChecklist'
import { useSchemaStore, useUIStore } from '@/stores'
import type { ChecklistConfig, DashboardCardEntry, Entity } from '@/types'
import { isPropertyRedacted } from '@/utils/affordances'
import { entityDisplayTitle } from '@/utils/entityDisplay'
import { formatCellValue } from '@/utils/format'

const props = defineProps<{
  config: ChecklistConfig
  card: DashboardCardEntry
  rows: Entity[]
  world?: string
  labelledBy: string
}>()
const emit = defineEmits<{ open: [event: MouseEvent, entity: Entity] }>()

const { t } = useI18n()
const schemaStore = useSchemaStore()
const uiStore = useUIStore()
const { box, busy, toggle, unavailable } = useChecklist({
  config: () => props.config,
  rows: () => props.rows,
  sort: () => props.card.sort,
  world: () => props.world,
})

const items = computed(() =>
  props.rows.map((entity) => {
    const { property, done } = props.config
    const title = entityDisplayTitle(entity)
    return {
      entity,
      title,
      ...box(entity),
      label: t('list.toggle.label', {
        field: schemaStore.getEnumLabel(done, property, entity.type) ?? done,
        title,
      }),
      date: dateText(entity),
    }
  })
)

function dateText(entity: Entity): string {
  const property = props.config.date
  if (!property) return ''
  if (isPropertyRedacted(property, entity._redacted)) return t('dashboard.hidden')
  const type = schemaStore.getEntityType(entity.type)
  return formatCellValue(entity.properties[property], property, type, uiStore.effectiveTimezone)
}

/** Keeps the native box as it is while its previous click is still saving. */
function holdWhileBusy(event: MouseEvent, id: string) {
  if (busy(id)) event.preventDefault()
}
</script>

<template>
  <div>
    <p v-if="unavailable" class="checklist-note" role="status">
      {{ t('dashboard.checklist.unavailable') }}
    </p>
    <ul class="checklist" :aria-labelledby="labelledBy">
      <li v-for="item in items" :key="item.entity.id" class="checklist-row">
        <span class="checklist-box" @click.capture="holdWhileBusy($event, item.entity.id)">
          <RlCheckbox
            :model-value="item.checked"
            :label="item.label"
            label-hidden
            :disabled="item.disabled"
            @update:model-value="toggle(item.entity)"
          />
        </span>
        <router-link
          :to="`/entity/${item.entity.type}/${item.entity.id}`"
          class="checklist-title"
          :class="{ 'checklist-title--done': item.checked }"
          @click.capture="emit('open', $event, item.entity)"
        >
          {{ item.title }}
        </router-link>
        <span v-if="item.date" class="checklist-date">{{ item.date }}</span>
      </li>
    </ul>
  </div>
</template>

<style scoped>
.checklist {
  margin: 0;
  padding: 0;
  list-style: none;
}

.checklist-row {
  display: flex;
  align-items: flex-start;
  gap: var(--space-sm);
  padding: var(--space-sm) 0;
  border-bottom: 1px solid var(--rl-color-border);
}

.checklist-row:last-child {
  border-bottom: none;
}

.checklist-box {
  display: inline-flex;
  flex: none;
}

.checklist-title {
  flex: 1;
  min-width: 0;
  overflow-wrap: anywhere;
  color: var(--rl-color-text);
  text-decoration: none;
}

.checklist-title:hover {
  text-decoration: underline;
}

.checklist-title--done {
  color: var(--rl-color-text-muted);
}

.checklist-date {
  flex: none;
  color: var(--rl-color-text-muted);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.checklist-note {
  margin: 0 0 var(--space-sm);
  color: var(--rl-color-text-muted);
  font-size: var(--font-size-sm);
}
</style>

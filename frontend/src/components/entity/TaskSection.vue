<script setup lang="ts">
/**
 * A `display: table` section shown as a list of tasks, for a section named by
 * `ui.deck.entity_pages.<type>.task_sections`. It stays a table for a screen
 * reader, with a visually hidden header, and shares the order handle, the
 * link cell and the create control with the ordinary table section.
 */
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { Check, ChartPie, Circle, Pencil } from 'lucide-vue-next'
import type { RowMove } from 'rela-components/components/table/types'
import RlTotals from 'rela-components/components/data/RlTotals.vue'
import type { TotalRow } from 'rela-components/components/data/types'
import type { ViewSection, ViewSectionCreate, ViewSectionCreateTarget } from '@/api/views'
import { sectionRowLabel } from '@/composables/useSectionReorder'
import { sectionColumnLabel } from '@/utils/sectionTable'
import OrderedSectionRow from './OrderedSectionRow.vue'
import SectionCreateButton from './SectionCreateButton.vue'
import SectionTableCellContent from './SectionTableCellContent.vue'
import { taskRow, type TaskSectionLayout } from './taskSection'

const props = defineProps<{
  section: ViewSection
  /** What the add control offers. */
  create?: ViewSectionCreate
  layout: TaskSectionLayout
  totals: TotalRow[]
  /** The element id of the row of an entity. */
  anchor: (id: string) => string | undefined
  /** Whether the reader may reorder the rows. */
  movable: boolean
  /** What to announce about the last keyboard move. */
  moveStatus: string
  orderGroup: string
}>()

const emit = defineEmits<{
  reorder: [move: RowMove]
  'link-click': [event: MouseEvent, target: { id: string; type: string }, link: string]
  edit: [formId: string, row: { id: string; _self?: string }]
  create: [create: ViewSectionCreate, target: ViewSectionCreateTarget]
}>()

const { t } = useI18n()
const icons = { done: Check, open: ChartPie, unknown: Circle }
const headingId = computed(() => `${props.section.sectionId}-heading`)
const rows = computed(() => (props.section.rows ?? []).map((row) => taskRow(row, props.layout)))

function header(index: number): string {
  return sectionColumnLabel(props.section.columns?.[index])
}
</script>

<template>
  <section
    :id="section.sectionId"
    class="task-section"
    :aria-labelledby="section.heading ? headingId : undefined"
  >
    <h2 v-if="section.heading" class="task-section__heading">
      <span :id="headingId">{{ section.heading }}</span> · {{ rows.length }}
    </h2>
    <p v-if="rows.length === 0" class="task-section__empty">
      {{ section.emptyMessage || t('entity.noItems') }}
    </p>
    <div v-else class="task-section__rows">
      <table
        class="task-table"
        role="table"
        :aria-labelledby="section.heading ? headingId : undefined"
      >
        <thead class="rl-visually-hidden" role="rowgroup">
          <tr role="row">
            <th v-if="movable" role="columnheader">{{ t('entity.order') }}</th>
            <th role="columnheader">{{ header(layout.title) }}</th>
            <th v-if="layout.date >= 0" role="columnheader">{{ header(layout.date) }}</th>
            <th v-if="layout.person >= 0" role="columnheader">{{ header(layout.person) }}</th>
            <th role="columnheader">{{ t('common.edit') }}</th>
          </tr>
        </thead>
        <tbody role="rowgroup">
          <component
            :is="movable ? OrderedSectionRow : 'tr'"
            v-for="task in rows"
            :id="anchor(task.row.entityId)"
            :key="task.row.entityId"
            role="row"
            class="task-row"
            :class="{ 'task-row--done': task.state === 'done', 'task-row--late': task.late }"
            v-bind="
              movable
                ? { rowId: task.row.entityId, title: sectionRowLabel(task.row), group: orderGroup }
                : {}
            "
            @reorder="(move: RowMove) => emit('reorder', move)"
          >
            <td class="task-row__title" role="cell">
              <div class="task-row__main">
                <span
                  class="task-row__icon"
                  role="img"
                  :aria-label="task.status || t('entity.taskSection.noStatus')"
                  :title="task.status || t('entity.taskSection.noStatus')"
                >
                  <component :is="icons[task.state]" :size="18" aria-hidden="true" />
                </span>
                <span class="task-row__text">
                  <SectionTableCellContent
                    v-if="task.row.cells[layout.title]"
                    :cell="task.row.cells[layout.title]!"
                    :property="section.columns?.[layout.title]?.property"
                    :row="task.row"
                    @link-click="(e, target, link) => emit('link-click', e, target, link)"
                  />
                </span>
              </div>
            </td>
            <td
              v-if="layout.date >= 0"
              class="task-row__date"
              :class="{ 'task-row__date--empty': !task.date }"
              role="cell"
            >
              <span v-if="task.late" class="rl-visually-hidden">{{
                t('entity.taskSection.late')
              }}</span>
              {{ task.date }}
            </td>
            <td v-if="layout.person >= 0" class="task-row__person" role="cell">
              {{ task.person }}
            </td>
            <td class="task-row__actions" role="cell">
              <button
                v-if="task.row.editFormId"
                type="button"
                class="task-row__edit"
                :title="t('common.edit')"
                :aria-label="t('common.edit')"
                @click="
                  emit('edit', task.row.editFormId, {
                    id: task.row.entityId,
                    _self: task.row._self,
                  })
                "
              >
                <Pencil :size="14" aria-hidden="true" />
              </button>
            </td>
          </component>
        </tbody>
      </table>
    </div>
    <RlTotals
      v-if="totals.length"
      class="task-section__totals"
      :rows="totals"
      :label="
        section.heading
          ? t('entity.sectionTotals', { heading: section.heading })
          : t('entity.totals')
      "
    />
    <span v-if="movable" class="rl-visually-hidden" role="status">{{ moveStatus }}</span>
    <p v-if="section.incomplete" class="task-section__note">{{ t('entity.sectionIncomplete') }}</p>
    <SectionCreateButton
      class="task-section__create"
      :create="create"
      :label="layout.config.add_label"
      plain
      @select="(create, target) => emit('create', create, target)"
    />
  </section>
</template>

<style scoped>
.task-section {
  scroll-margin-top: 20px;
}

.task-section__heading {
  margin: 0;
  padding-bottom: var(--space-md);
  border-bottom: 1px solid var(--rl-color-border);
  color: var(--rl-color-text-muted);
  font-size: var(--font-size-base);
  font-weight: 400;
}

.task-section__empty,
.task-section__note {
  margin: 0;
  padding: var(--space-md) 0;
  color: var(--rl-color-text-muted);
}

.task-section__empty {
  border-bottom: 1px solid var(--rl-color-border);
}

.task-section__rows {
  container: task-section / inline-size;
}

.task-section__totals {
  margin-top: var(--space-sm);
}

.task-section__create {
  margin-top: var(--space-sm);
}

/* The plus sign lines up with the status icons. */
.task-section__create :deep(.rl-button) {
  padding-inline: 0 var(--space-sm);
  font-size: var(--font-size-base);
  font-weight: 400;
}

.task-table {
  width: 100%;
  border-collapse: collapse;
  font-size: var(--font-size-base);
}

.task-row {
  position: relative;
}

/* The order handle sits in the page margin, so the rows start in line with
   the heading. */
.task-row > :deep(td.ordered-row__handle-cell) {
  position: absolute;
  top: 0;
  left: -18px;
  width: auto;
  padding: 11px 0;
  border-bottom: none;
}

.task-row > td {
  padding: 12px 0;
  border-bottom: 1px solid var(--rl-color-border);
  vertical-align: top;
}

.task-row__main {
  display: flex;
  gap: var(--space-sm);
}

.task-row__icon {
  display: inline-flex;
  flex: none;
  align-items: center;
  height: 1.5em;
  color: var(--rl-color-text-muted);
}

.task-row__text {
  min-width: 0;
  overflow-wrap: anywhere;
  color: var(--rl-color-text);
  line-height: 1.5;
}

.task-row__text :deep(a) {
  color: inherit;
  text-decoration: none;
}

.task-row__text :deep(a:hover) {
  text-decoration: underline;
}

.task-row > .task-row__date,
.task-row > .task-row__person {
  width: 1px;
  padding-left: var(--space-lg);
  color: var(--rl-color-text-muted);
  line-height: 1.5;
  white-space: nowrap;
}

.task-row--done > .task-row__date,
.task-row--done > .task-row__person {
  color: var(--rl-color-success-fg);
}

.task-row--late > .task-row__date,
.task-row--late > .task-row__person {
  color: var(--rl-color-danger);
}

.task-row > .task-row__actions {
  width: 1px;
  padding-left: var(--space-xs);
}

.task-row__edit {
  display: inline-flex;
  align-items: center;
  height: 1.5em;
  padding: 0 4px;
  border: none;
  border-radius: var(--radius-sm);
  background: none;
  color: var(--rl-color-text-muted);
  font-size: inherit;
  cursor: pointer;
}

.task-row__edit:hover {
  background: var(--rl-color-bg-hover);
  color: var(--rl-color-text);
}

/* With a mouse, the row controls show on the row in use only. */
@media (hover: hover) {
  .task-row:not(:hover, :focus-within) .task-row__edit,
  .task-row:not(:hover, :focus-within) :deep(.ordered-row__handle) {
    opacity: 0;
  }
}

/* A narrow list puts the date and the person on a line under the title. */
@container task-section (max-width: 480px) {
  .task-table,
  .task-table tbody {
    display: block;
  }

  .task-row {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr) auto;
    padding: 10px 0;
    border-bottom: 1px solid var(--rl-color-border);
  }

  .task-row > td {
    padding-block: 0;
    border-bottom: none;
  }

  .task-row > .task-row__title {
    grid-column: 1 / 3;
    grid-row: 1;
  }

  .task-row > .task-row__date {
    grid-column: 1;
    grid-row: 2;
    width: auto;
    padding-left: calc(18px + var(--space-sm));
  }

  .task-row > .task-row__person {
    grid-column: 2;
    grid-row: 2;
    width: auto;
    padding-left: var(--space-md);
    overflow-wrap: anywhere;
    white-space: normal;
  }

  .task-row > .task-row__date--empty + .task-row__person {
    padding-left: 0;
  }

  .task-row > .task-row__actions {
    grid-column: 3;
    grid-row: 1;
    width: auto;
  }
}
</style>

<script setup lang="ts">
/**
 * The Filter button that opens the property/value picker, shared by SearchView
 * and a list without configured filter controls. A list with such controls
 * shows the picker inside FilterBar instead.
 *
 * `mode="list"` offers the properties of `entityType` only. `mode="search"`
 * offers the properties of every entity type plus a synthetic `type` option.
 */
import { ref, onMounted, onBeforeUnmount } from 'vue'
import { useI18n } from 'vue-i18n'
import type { EntityType } from '@/types'
import { useAnchoredPanel } from 'rela-components/composables/useAnchoredPanel'
import AdHocFilterPicker from './AdHocFilterPicker.vue'
import FilterTrigger from './FilterTrigger.vue'

const { activeCount = 0 } = defineProps<{
  mode: 'list' | 'search'
  entityType?: EntityType
  lockedProperties?: Set<string>
  /** How many filters are active, shown on the button. */
  activeCount?: number
}>()

const emit = defineEmits<{
  apply: [property: string, value: string]
}>()

const { t } = useI18n()

const isOpen = ref(false)
const containerRef = ref<HTMLElement | null>(null)
const panelRef = ref<HTMLElement | null>(null)

// Kept inside the viewport: the button sits mid-row, so a panel tied to one
// of its edges runs off a phone's screen.
const { floatingStyles } = useAnchoredPanel(containerRef, panelRef, { placement: 'bottom-start' })

function bindPanel(el: unknown) {
  panelRef.value = (el as InstanceType<typeof AdHocFilterPicker> | null)?.$el ?? null
}

function open() {
  isOpen.value = true
}

function close() {
  if (!isOpen.value) return
  containerRef.value?.querySelector<HTMLElement>('button')?.focus()
  isOpen.value = false
}

function toggle() {
  if (isOpen.value) close()
  else open()
}

function handleApply(property: string, value: string) {
  emit('apply', property, value)
  close()
}

function handleClickOutside(e: MouseEvent) {
  if (!containerRef.value?.contains(e.target as Node)) isOpen.value = false
}

onMounted(() => {
  document.addEventListener('click', handleClickOutside)
})
onBeforeUnmount(() => {
  document.removeEventListener('click', handleClickOutside)
})

defineExpose({ open, close })
</script>

<template>
  <div ref="containerRef" class="adhoc-filter-menu">
    <FilterTrigger
      class="filter-btn"
      :count="activeCount"
      aria-haspopup="dialog"
      :aria-expanded="isOpen"
      @click.stop="toggle"
    />

    <AdHocFilterPicker
      v-if="isOpen"
      :ref="bindPanel"
      class="filter-menu"
      role="dialog"
      :aria-label="t('list.filter.title')"
      :style="floatingStyles"
      :mode="mode"
      :entity-type="entityType"
      :locked-properties="lockedProperties"
      @click.stop
      @apply="handleApply"
      @cancel="close"
    />
  </div>
</template>

<style scoped>
.adhoc-filter-menu {
  position: relative;
  /* As tall as the control beside it, in a row that stretches its items. */
  display: flex;
  align-self: stretch;
}

.filter-menu {
  z-index: 100;
  width: 280px;
  max-width: calc(100vw - 16px);
  overflow-y: auto;
  border: 1px solid var(--rl-color-border);
  border-radius: 8px;
  background: var(--rl-color-bg-raised);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
}
</style>

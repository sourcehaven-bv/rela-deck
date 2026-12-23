<script setup lang="ts">
/**
 * Property/value picker, used by AdHocFilterMenu on its own and by FilterBar
 * under the configured filter controls.
 *
 * Two-step flow: pick a property (or "type"), then pick a value (enum list
 * for properties that declare `values`, free-text input otherwise). Emits
 * `apply(property, value)` once the user commits, and `cancel` on Escape in
 * the first step.
 *
 * `lockedProperties` hides options the caller already covers (active ad-hoc
 * filters, statically-pinned config filters) so the picker can't produce a
 * duplicate.
 */
import { ref, computed, nextTick, onMounted, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useSchemaStore } from '@/stores'
import type { EntityType, PropertyDef } from '@/types'
import RlButton from 'rela-components/components/common/RlButton.vue'
import RlIconButton from 'rela-components/components/common/RlIconButton.vue'

interface FilterOption {
  category: 'type' | 'property'
  property: string
  label: string
  propertyDef?: PropertyDef
}

const {
  mode,
  entityType,
  lockedProperties = new Set<string>(),
} = defineProps<{
  /**
   * `list`: only the properties of the bound `entityType` are offered.
   *   Required when this prop is set.
   * `search`: properties unioned across all entity types in the schema,
   *   plus a synthetic `type` option.
   *
   * Made explicit (rather than implicit-on-`entityType`) because the list
   * mode's `entityType` ref can transiently be undefined while the schema
   * store loads — falling through to the all-types union would offer
   * properties that don't exist on the actual list type, producing
   * silent zero-result pages once the user applies them.
   */
  mode: 'list' | 'search'
  entityType?: EntityType
  lockedProperties?: Set<string>
}>()

const emit = defineEmits<{
  apply: [property: string, value: string]
  cancel: []
}>()

const { t } = useI18n()
const schemaStore = useSchemaStore()

// Literal keys, so the unused-key check can see them.
const CATEGORY_LABELS = {
  type: 'list.adhoc.category.type',
  property: 'list.adhoc.category.property',
} as const

const search = ref('')
const menuIndex = ref(0)
const selected = ref<FilterOption | null>(null)
const valueInput = ref('')

const rootRef = ref<HTMLDivElement | null>(null)
const searchInputRef = ref<HTMLInputElement | null>(null)
const valueInputRef = ref<HTMLInputElement | null>(null)

const allOptions = computed((): FilterOption[] => {
  const out: FilterOption[] = []
  const seen = new Set<string>()

  if (mode === 'search') {
    out.push({ category: 'type', property: 'type', label: t('list.adhoc.entityType') })
    for (const [, typeDef] of schemaStore.entityTypes) {
      for (const [name, def] of Object.entries(typeDef.properties)) {
        if (seen.has(name)) continue
        seen.add(name)
        out.push({
          category: 'property',
          property: name,
          label: name,
          propertyDef: def,
        })
      }
    }
  } else {
    if (!entityType) return []
    for (const [name, def] of Object.entries(entityType.properties)) {
      out.push({
        category: 'property',
        property: name,
        label: name,
        propertyDef: def,
      })
    }
  }

  return out.filter((o) => !lockedProperties.has(o.property))
})

const filteredOptions = computed(() => {
  if (!search.value) return allOptions.value
  const q = search.value.toLowerCase()
  return allOptions.value.filter(
    (o) => o.label.toLowerCase().includes(q) || o.property.toLowerCase().includes(q)
  )
})

// The property's own enum values come first. In search mode a property may have
// enum values on OTHER entity types, so those are offered next. That hides the
// fact that some types accept any string for the same property name.
const valueOptions = computed((): string[] => {
  if (!selected.value) return []

  if (selected.value.category === 'type') {
    const types: string[] = []
    for (const [name] of schemaStore.entityTypes) types.push(name)
    return types
  }

  const propDef = selected.value.propertyDef
  if (propDef?.values?.length) return propDef.values

  if (mode === 'search') {
    const all = new Set<string>()
    for (const [, typeDef] of schemaStore.entityTypes) {
      const p = typeDef.properties[selected.value.property]
      if (p?.values) p.values.forEach((v) => all.add(v))
    }
    return Array.from(all)
  }

  return []
})

// Display label for a value option in the picker. Prefers the selected
// property's own labels; in search mode falls back to a cross-type lookup via
// the schema store. Value stays the filter identity — labels are display-only.
function valueLabel(value: string): string {
  const sel = selected.value
  if (!sel) return value
  const inline = sel.propertyDef?.labels?.[value]
  if (inline !== undefined) return inline
  return schemaStore.getEnumLabel(value, sel.property) ?? value
}

/**
 * Switches between the two steps and keeps the focus inside the picker. The
 * focused control may be about to disappear, and a panel around the picker
 * closes when the focus falls back to the page.
 */
async function showStep(option: FilterOption | null) {
  rootRef.value?.focus()
  selected.value = option
  valueInput.value = ''
  search.value = ''
  menuIndex.value = 0
  await nextTick()
  const input = option ? valueInputRef.value : searchInputRef.value
  input?.focus()
}

function commit(value: string) {
  if (!selected.value || !value) return
  emit('apply', selected.value.property, value)
}

/**
 * Whether a key is the picker's alone. The value list is not a text field, so
 * without this the view's own shortcuts would act on the same key press. Tab,
 * the closing Escape and modified keys stay with the surroundings.
 */
function keepsKey(e: KeyboardEvent): boolean {
  if (e.key === 'Tab' || e.metaKey || e.ctrlKey) return false
  return e.key !== 'Escape' || selected.value !== null
}

function handleKeydown(e: KeyboardEvent) {
  if (keepsKey(e)) e.stopPropagation()
  const options = selected.value ? valueOptions.value : filteredOptions.value

  switch (e.key) {
    case 'ArrowDown':
      e.preventDefault()
      menuIndex.value = Math.min(options.length - 1, menuIndex.value + 1)
      break
    case 'ArrowUp':
      e.preventDefault()
      menuIndex.value = Math.max(0, menuIndex.value - 1)
      break
    case 'Enter':
      if (e.target instanceof HTMLButtonElement) break
      e.preventDefault()
      if (selected.value) {
        const v =
          valueOptions.value.length > 0 ? valueOptions.value[menuIndex.value] : valueInput.value
        if (v) commit(v)
      } else {
        const o = filteredOptions.value[menuIndex.value]
        if (o) showStep(o)
      }
      break
    case 'Escape':
      e.preventDefault()
      if (selected.value) {
        showStep(null)
      } else {
        emit('cancel')
      }
      break
    case 'Backspace':
      if (selected.value && !valueInput.value) {
        e.preventDefault()
        showStep(null)
      }
      break
  }
}

// Reset highlight when option list changes (e.g., user typed in search box).
watch(filteredOptions, () => {
  menuIndex.value = 0
})

onMounted(() => searchInputRef.value?.focus())
</script>

<template>
  <div ref="rootRef" class="filter-picker" tabindex="-1" @keydown="handleKeydown">
    <template v-if="!selected">
      <input
        ref="searchInputRef"
        v-model="search"
        type="text"
        :placeholder="t('list.adhoc.searchProperties')"
        class="filter-search"
      />
      <div class="filter-options">
        <div
          v-for="(option, index) in filteredOptions"
          :key="option.property"
          class="filter-option"
          :class="{ highlighted: index === menuIndex }"
          @click="showStep(option)"
          @mouseenter="menuIndex = index"
        >
          <span class="option-category">{{ t(CATEGORY_LABELS[option.category]) }}</span>
          <span class="option-label">{{ option.label }}</span>
        </div>
        <div v-if="filteredOptions.length === 0" class="filter-empty">
          {{ t('list.adhoc.noMatches') }}
        </div>
      </div>
    </template>

    <template v-else>
      <div class="filter-header">
        <RlIconButton icon="arrow-left" :label="t('common.back')" @click="showStep(null)" />
        <span>{{ selected.label }}</span>
      </div>

      <div v-if="valueOptions.length > 0" class="filter-options">
        <div
          v-for="(value, index) in valueOptions"
          :key="value"
          class="filter-option"
          :class="{ highlighted: index === menuIndex }"
          @click="commit(value)"
          @mouseenter="menuIndex = index"
        >
          {{ valueLabel(value) }}
        </div>
      </div>

      <div v-else class="filter-text-input">
        <input
          ref="valueInputRef"
          v-model="valueInput"
          type="text"
          :placeholder="t('list.adhoc.enterValue')"
          class="filter-search"
        />
        <RlButton variant="primary" size="sm" :disabled="!valueInput" @click="commit(valueInput)">
          {{ t('common.apply') }}
        </RlButton>
      </div>
    </template>
  </div>
</template>

<style scoped>
.filter-picker:focus {
  outline: none;
}

.filter-search {
  width: 100%;
  padding: 10px 12px;
  border: none;
  border-bottom: 1px solid var(--rl-color-border);
  font-size: 14px;
  outline: none;
  background: var(--rl-color-bg-raised);
  color: var(--rl-color-text);
}

.filter-search:focus {
  background: var(--rl-color-bg-hover);
}

.filter-header {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 12px;
  border-bottom: 1px solid var(--rl-color-border);
  background: var(--rl-color-bg-hover);
  font-weight: 500;
  font-size: 14px;
}

.filter-options {
  max-height: 240px;
  overflow-y: auto;
}

.filter-option {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 12px;
  cursor: pointer;
  font-size: 14px;
  transition: background 0.1s;
}

.filter-option:hover,
.filter-option.highlighted {
  background: var(--rl-color-bg-hover);
}

.option-category {
  font-size: 10px;
  text-transform: uppercase;
  color: var(--rl-color-text-muted);
  background: var(--rl-color-border);
  padding: 2px 6px;
  border-radius: 3px;
  font-weight: 500;
}

.option-label {
  flex: 1;
}

.filter-empty {
  padding: 16px;
  text-align: center;
  color: var(--rl-color-text-muted);
  font-size: 14px;
}

.filter-text-input {
  display: flex;
  gap: 8px;
  padding: 12px;
}

.filter-text-input .filter-search {
  flex: 1;
  border: 1px solid var(--rl-color-border);
  border-radius: 6px;
}
</style>

<script setup lang="ts">
/**
 * The free-text search of a view's toolbar: an icon and a word at rest, a text
 * field while it has the focus or holds text.
 *
 * The input is always there and covers the whole control, so a click, Tab and
 * a screen reader reach it in either state.
 *
 * Mirrors the keystroke debounce strategy in FilterBar.vue (250ms): emits
 * `update:modelValue` after the user stops typing, plus immediately on clear
 * and on Enter. External value changes (URL deep-link, programmatic) replace
 * the local buffer unless a debounce is in flight — in which case the user's
 * in-progress text wins.
 */
import { computed, ref, watch, onBeforeUnmount } from 'vue'
import { useI18n } from 'vue-i18n'
import RlIcon from 'rela-components/components/common/RlIcon.vue'

const TEXT_DEBOUNCE_MS = 250

const { t } = useI18n()

const props = defineProps<{
  modelValue: string
  placeholder?: string
}>()

const emit = defineEmits<{
  'update:modelValue': [value: string]
}>()

const inputRef = ref<HTMLInputElement | null>(null)
const local = ref(props.modelValue)
const focused = ref(false)
const expanded = computed(() => focused.value || local.value !== '')
const hint = computed(() => props.placeholder || t('list.searchPlaceholder'))
let debounceTimer: ReturnType<typeof setTimeout> | null = null

watch(
  () => props.modelValue,
  (v) => {
    if (debounceTimer !== null) return
    local.value = v
  }
)

function flushDebounce() {
  if (debounceTimer === null) return
  clearTimeout(debounceTimer)
  debounceTimer = null
}

function emitNow() {
  flushDebounce()
  emit('update:modelValue', local.value)
}

function handleInput() {
  flushDebounce()
  debounceTimer = setTimeout(() => {
    debounceTimer = null
    emit('update:modelValue', local.value)
  }, TEXT_DEBOUNCE_MS)
}

function handleClear() {
  local.value = ''
  emitNow()
  inputRef.value?.focus()
}

function handleKeydown(e: KeyboardEvent) {
  if (e.key === 'Escape') {
    if (local.value) {
      e.preventDefault()
      handleClear()
    } else {
      inputRef.value?.blur()
    }
  }
}

function focus() {
  inputRef.value?.focus()
  inputRef.value?.select()
}

onBeforeUnmount(() => {
  flushDebounce()
})

defineExpose({ focus })
</script>

<template>
  <div class="search-box" :class="{ 'search-box--open': expanded }">
    <RlIcon name="search" :size="16" />
    <span v-if="!expanded" class="search-word" aria-hidden="true">{{ t('common.search') }}</span>
    <input
      ref="inputRef"
      v-model="local"
      type="search"
      :placeholder="hint"
      :aria-label="hint"
      aria-keyshortcuts="/"
      @input="handleInput"
      @focus="focused = true"
      @blur="focused = false"
      @keyup.enter="emitNow"
      @keydown="handleKeydown"
    />
    <button
      v-if="local"
      type="button"
      class="clear-btn"
      :title="t('list.clearSearch')"
      @click="handleClear"
    >
      &times;
    </button>
  </div>
</template>

<style scoped>
/* At rest the control is as wide as its icon and word, and looks like the
   toolbar buttons beside it (RlButton's ghost variant). */
.search-box {
  position: relative;
  display: flex;
  flex: 0 1 auto;
  align-items: center;
  gap: var(--rl-space-2);
  box-sizing: border-box;
  min-height: var(--rl-control-height);
  padding: 0 var(--rl-space-3);
  border-radius: var(--rl-radius-md);
  color: var(--rl-color-text-muted);
  font-size: var(--rl-font-size-md);
  font-weight: var(--rl-font-weight-medium);
  white-space: nowrap;
}

.search-box:hover {
  background: var(--rl-color-bg-hover);
  color: var(--rl-color-text);
}

/* `width`, not `flex-basis`: the tools row is sized to its content, and a
   basis does not count for that. */
.search-box--open,
.search-box--open:hover {
  width: 15rem;
  min-width: 8rem;
  background: var(--rl-color-bg-raised);
  box-shadow: inset 0 0 0 1px var(--rl-color-border-strong);
  color: var(--rl-color-text-muted);
}

input {
  position: absolute;
  inset: 0;
  box-sizing: border-box;
  width: 100%;
  height: 100%;
  padding: 0 var(--rl-space-3);
  border: none;
  border-radius: inherit;
  background: transparent;
  color: var(--rl-color-text);
  font: inherit;
  font-weight: var(--rl-font-weight-normal, 400);
  appearance: none;
  cursor: pointer;
}

.search-box--open input {
  /* Clear of the icon on the left and the clear button on the right. */
  padding: 0 36px;
  cursor: text;
}

/* The word stands in for the hint while the control is at rest. */
input::placeholder {
  color: transparent;
}

.search-box--open input::placeholder {
  color: var(--rl-color-text-muted);
  opacity: 1;
}

input:focus {
  outline: 2px solid var(--rl-color-focus);
  outline-offset: 2px;
}

input::-webkit-search-cancel-button,
input::-webkit-search-decoration {
  -webkit-appearance: none;
}

.clear-btn {
  position: absolute;
  right: 6px;
  width: 24px;
  height: 24px;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0;
  background: var(--rl-color-bg-hover);
  border: none;
  border-radius: 50%;
  font-size: 16px;
  line-height: 1;
  cursor: pointer;
  color: var(--rl-color-text-muted);
}

.clear-btn:hover {
  background: var(--rl-color-border);
  color: var(--rl-color-text);
}

@media (pointer: coarse) {
  .search-box {
    min-height: var(--rl-tap-target);
  }
}

/* On a phone the tools row spans the screen. The auto margin keeps the items
   at its right edge, so an opening search box grows into the free space and
   leaves Filter and Sort where they are. */
@media (max-width: 767px) {
  .search-box {
    margin-left: auto;
  }

  .search-box--open {
    flex-grow: 1;
    width: 8rem;
    max-width: 15rem;
  }
}
</style>

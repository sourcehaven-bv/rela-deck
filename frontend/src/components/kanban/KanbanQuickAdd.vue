<script setup lang="ts">
/**
 * The quick-add input at the foot of a kanban column or swimlane cell
 * (TKT-IP4273S). Enter hands the trimmed title to the board, which does the
 * create; this component only owns the text, the busy state and the error.
 *
 * The board passes `submit` as a function that resolves to whether the card
 * was created. On success the text clears and the input keeps focus, so a
 * facilitator can type the next card straight away. On failure the text
 * stays, so nothing typed is lost, and the error shows under the input.
 *
 * While a create is out the input is read-only rather than disabled: a
 * disabled input drops focus, and the next card would need a click.
 */
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { Plus } from 'lucide-vue-next'
import RlTextField from 'rela-components/components/form/RlTextField.vue'

const props = defineProps<{
  /** The accessible name, naming the column and the lane. */
  label: string
  /** The visible text; absent shows the default. */
  placeholder?: string
  /** Creates the card. Resolves to an error message, or '' when it worked. */
  submit: (title: string) => Promise<string>
}>()

const { t } = useI18n()
const text = ref('')
const busy = ref(false)
const error = ref('')

async function onEnter(event: KeyboardEvent) {
  // An IME composition commits with Enter; that Enter is not a submit.
  if (event.isComposing || busy.value) return
  const title = text.value.trim()
  if (!title) return
  busy.value = true
  try {
    error.value = await props.submit(title)
    if (!error.value) text.value = ''
  } finally {
    busy.value = false
  }
}

function onEscape() {
  text.value = ''
  error.value = ''
}
</script>

<template>
  <div class="kanban-quick-add" data-testid="kanban-quick-add">
    <Plus class="kanban-quick-add__icon" :size="16" aria-hidden="true" />
    <RlTextField
      v-model="text"
      :label="label"
      label-hidden
      :placeholder="placeholder || t('kanban.quickAddPlaceholder')"
      :readonly="busy"
      :error="error || undefined"
      autocomplete="off"
      @keydown.enter.prevent="onEnter"
      @keydown.esc.stop="onEscape"
    />
  </div>
</template>

<style scoped>
/* Reads as a plain "+ Add" line until the reader hovers or focuses it. */
.kanban-quick-add {
  position: relative;
  margin-top: var(--rl-space-3);
}

.kanban-quick-add__icon {
  position: absolute;
  top: 11px;
  left: 11px;
  color: var(--rl-color-text-muted);
  pointer-events: none;
}

.kanban-quick-add :deep(.rl-control) {
  height: 38px;
  padding-left: 36px;
}

.kanban-quick-add :deep(.rl-control:not(:hover, :focus, [aria-invalid])) {
  border-color: transparent;
  background: transparent;
}
</style>

<script setup lang="ts">
import { useI18n } from 'vue-i18n'

/**
 * The end of a properties section with `hide_empty_fields`: a note when it
 * shows no field at all, and where `offered` the button in a dividing line that
 * shows the empty fields of the page, or hides them again.
 */
const props = defineProps<{
  showing: boolean
  allEmpty: boolean
  offered: boolean
}>()

const emit = defineEmits<{ toggle: [show: boolean] }>()

const { t } = useI18n()
</script>

<template>
  <p v-if="props.allEmpty && !props.showing" class="empty-fields-none">
    {{ t('entity.emptyFields.none') }}
  </p>
  <div v-if="props.offered" class="empty-fields-toggle">
    <button type="button" data-testid="empty-fields-toggle" @click="emit('toggle', !props.showing)">
      {{ props.showing ? t('entity.emptyFields.hide') : t('entity.emptyFields.show') }}
    </button>
  </div>
</template>

<style scoped>
.empty-fields-toggle {
  display: flex;
  align-items: center;
  gap: var(--space-sm);
  margin-top: var(--space-sm);
}

.empty-fields-toggle::before,
.empty-fields-toggle::after {
  content: '';
  flex: 1;
  border-top: 1px solid var(--rl-color-border);
}

.empty-fields-toggle button {
  min-height: 24px;
  padding: 0 var(--space-xs);
  border: 0;
  border-radius: var(--rl-radius-sm);
  background: none;
  color: var(--rl-color-text-muted);
  font: inherit;
  font-size: var(--font-size-sm);
  cursor: pointer;
}

.empty-fields-toggle button:hover {
  color: var(--rl-color-text);
}

@media (pointer: coarse) {
  .empty-fields-toggle button {
    min-height: var(--rl-tap-target);
  }
}

.empty-fields-none {
  margin: 0 0 var(--space-xs);
  color: var(--rl-color-text-muted);
  font-size: var(--font-size-sm);
}
</style>

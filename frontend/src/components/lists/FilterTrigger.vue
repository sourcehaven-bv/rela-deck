<script setup lang="ts">
/**
 * The toolbar's Filter button, with the number of active filters. Every view
 * opens it with the F key.
 */
import { useI18n } from 'vue-i18n'
import ToolbarButton from './ToolbarButton.vue'

const { count } = defineProps<{ count: number }>()

const { t } = useI18n()
</script>

<template>
  <ToolbarButton icon="list-filter" :active="count > 0" aria-keyshortcuts="F">
    {{ t('list.filter.button') }}
    <span v-if="count" class="filter-count" data-testid="filter-menu-count">{{ count }}</span>
  </ToolbarButton>
</template>

<style scoped>
.filter-count {
  display: inline-block;
  min-width: 18px;
  margin-left: var(--rl-space-1);
  padding: 0 5px;
  border-radius: 9px;
  border: 1px solid var(--rl-color-accent);
  background: var(--rl-color-bg-hover);
  color: var(--rl-color-text);
  font-size: var(--font-size-xs);
  line-height: 16px;
  text-align: center;
}
</style>

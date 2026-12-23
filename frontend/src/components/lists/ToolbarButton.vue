<script setup lang="ts">
/**
 * One icon-and-word control of a view's toolbar: no border and no background
 * until hover. `active` gives it the accent colour, so a closed menu still
 * says that it changes what the view shows.
 */
import RlButton from 'rela-components/components/common/RlButton.vue'
import RlIcon from 'rela-components/components/common/RlIcon.vue'
import type { IconName } from 'rela-components/components/common/icons'

defineProps<{
  icon: IconName
  active?: boolean
}>()
</script>

<template>
  <RlButton variant="ghost" class="toolbar-button" :class="{ 'toolbar-button--active': active }">
    <template #icon><RlIcon :name="icon" :size="16" /></template>
    <slot />
  </RlButton>
</template>

<style scoped>
/* Two classes, to win from the library's own variant colour. */
.toolbar-button.toolbar-button--active {
  color: var(--rl-color-accent);
}
</style>

<script setup lang="ts">
/** A count on a board card: a number and an icon, read out as `name`. */
import type { Component } from 'vue'

defineProps<{ value: number; icon: Component; name: string }>()
</script>

<template>
  <span class="card-count" :title="name">
    <span aria-hidden="true">{{ value }}</span>
    <component :is="icon" class="card-count__icon" :size="14" aria-hidden="true" />
    <span class="rl-visually-hidden">{{ name }}</span>
  </span>
</template>

<style scoped>
.card-count {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

.card-count__icon {
  flex: none;
  color: var(--rl-color-text-muted);
}
</style>

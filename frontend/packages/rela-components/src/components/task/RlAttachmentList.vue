<script setup lang="ts">
/** Attachment cards of equal width, wrapping onto new rows as needed; one column when narrow. */
</script>

<template>
  <div class="rl-attachment-list"><slot /></div>
</template>

<style scoped>
.rl-attachment-list {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(260px, 100%), 1fr));
  gap: var(--rl-space-3) var(--rl-space-4);
}
</style>

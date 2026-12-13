<script setup lang="ts">
/**
 * The schema's `notice:` for an entity type: one operator sentence about
 * every entity of the type, shown on its detail page and its forms.
 *
 * The notice is plain text by contract, so it renders as text and never as
 * HTML. Empty or absent renders nothing. Styled like WorldBanner, so the
 * operator's notes read as one feature.
 */
defineProps<{
  notice?: string
}>()
</script>

<template>
  <p v-if="notice" class="type-notice" role="note" data-testid="type-notice">{{ notice }}</p>
</template>

<style scoped>
.type-notice {
  margin: 0 0 var(--space-md);
  padding: var(--space-sm) var(--space-md);
  font-size: var(--font-size-sm);
  color: var(--rl-color-text);
  white-space: pre-line;
  background: color-mix(in srgb, var(--rl-color-accent) 10%, transparent);
  border: 1px solid color-mix(in srgb, var(--rl-color-accent) 30%, transparent);
  border-radius: var(--radius-md);
}
</style>

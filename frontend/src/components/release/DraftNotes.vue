<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import type { Comment } from '@/api/comments'
import RlIcon from 'rela-components/components/common/RlIcon.vue'
defineProps<{ notes?: (Comment & { edition: number })[]; expanded: boolean }>()
const { t } = useI18n()
</script>
<template>
  <details v-if="notes?.length" :open="expanded">
    <summary>
      <RlIcon name="message" :size="15" aria-hidden="true" />
      {{ t('release.notesCount', { count: notes.length }, notes.length) }}
    </summary>
    <p v-for="note in notes" :key="note.id">
      <strong>{{ t('release.version', { number: note.edition }) }} · {{ note.author }}</strong
      ><br />{{ note.body }}
    </p>
  </details>
</template>
<style scoped>
details {
  font-size: var(--rl-font-size-sm);
  margin-top: var(--space-xs);
  background: var(--rl-color-info-bg);
  border-radius: var(--rl-radius-md);
  padding: var(--space-sm);
}
summary {
  display: flex;
  align-items: center;
  gap: var(--space-xs);
  cursor: pointer;
  color: var(--rl-color-accent);
  font-weight: 500;
}
summary svg {
  vertical-align: middle;
}
p {
  white-space: pre-wrap;
  margin: var(--space-sm) 0 0;
}
</style>

<script setup lang="ts">
import RlIcon from 'rela-components/components/common/RlIcon.vue'
import { useI18n } from 'vue-i18n'
import type { PublishedField } from './model'
defineProps<{ title: string; fields: PublishedField[] }>()
const { t } = useI18n()
</script>
<template>
  <div class="site">
    <div class="address"><RlIcon name="globe" />{{ t('release.preview') }}</div>
    <div class="mast"><RlIcon name="organization" :size="23" />{{ title }}</div>
    <article v-if="fields.length">
      <section v-for="f in fields" :key="f.key">
        <strong>{{ f.label }}</strong>
        <div>{{ f.value }}</div>
      </section>
    </article>
    <p v-else>{{ t('release.pick') }}</p>
  </div>
</template>
<style scoped>
.site {
  border: 1px solid var(--rl-color-border-strong);
  border-radius: var(--rl-radius-lg);
  overflow: hidden;
  background: var(--rl-color-bg);
  overflow-wrap: anywhere;
}
.address,
.mast {
  display: flex;
  gap: 8px;
  align-items: center;
  padding: 10px 20px;
}
.address {
  background: var(--rl-color-bg-hover);
  font-size: var(--rl-font-size-sm);
  color: var(--rl-color-text-muted);
}
.mast {
  background: var(--rl-color-accent-hover);
  color: var(--rl-color-text-inverse);
  font-size: var(--rl-font-size-lg);
  font-weight: 600;
  padding: 18px 26px;
}
article {
  padding: 26px;
  line-height: 1.55;
}
article section {
  margin-top: 18px;
}
.site p {
  padding: var(--space-md);
}
article section:first-child {
  margin-top: 0;
}
</style>

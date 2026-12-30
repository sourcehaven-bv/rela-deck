<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import RlSelect from 'rela-components/components/form/RlSelect.vue'

const props = defineProps<{ versions: number[] }>()
const selected = defineModel<string>({ required: true })
const { t } = useI18n()
const options = computed(() =>
  props.versions.map((number) => ({
    label: t('release.version', { number }),
    value: String(number),
  }))
)
</script>

<template>
  <div
    class="version-heading"
    role="heading"
    aria-level="2"
    :aria-label="t('release.version', { number: selected })"
  >
    <RlSelect v-model="selected" label-hidden :label="t('release.choose')" :options="options" />
  </div>
</template>

<style scoped>
.version-heading {
  width: fit-content;
  max-width: 100%;
  margin-inline-end: auto;
}
.version-heading :deep(select) {
  font-size: var(--rl-font-size-xl);
  font-weight: 600;
  color: var(--rl-color-text);
  padding-left: 0;
  background: transparent;
  border-color: transparent;
}
.version-heading :deep(select:hover) {
  background: var(--rl-color-bg-hover);
}
.version-heading :deep(select:focus-visible) {
  outline: 2px solid var(--rl-color-accent);
}
.version-heading :deep(option) {
  font-size: var(--rl-font-size-md);
  font-weight: 400;
  color: CanvasText;
  background: Canvas;
}
</style>

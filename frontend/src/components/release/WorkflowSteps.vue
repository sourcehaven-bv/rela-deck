<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import RlIcon from 'rela-components/components/common/RlIcon.vue'
import type { ReviewStep } from '@/types/deck'
const props = defineProps<{
  steps: ReviewStep[]
  stage: number
  finalized: boolean
  reviewed: boolean
}>()
function state(i: number) {
  const when = props.steps[i].when
  if (when === 'review') {
    if (props.reviewed) return 'done'
    if (props.finalized) return 'skipped'
  }
  if (i > props.stage) return 'pending'
  if (when === 'draft' || when === 'created' || when === 'approved' || i < props.stage)
    return 'done'
  return 'active'
}
const { t } = useI18n()
</script>
<template>
  <ol class="flow" :aria-label="t('release.progress')">
    <li
      v-for="(step, i) in steps"
      :key="step.when"
      :aria-current="i === stage ? 'step' : undefined"
    >
      <span class="marker" :class="state(i)">
        <RlIcon v-if="state(i) === 'done'" name="check" :size="14" :label="t('release.done')" />
        <span v-else-if="state(i) === 'skipped'" aria-hidden="true">–</span>
      </span>
      {{
        state(i) === 'skipped'
          ? t('release.skipped')
          : step.when === 'review' && reviewed
            ? t('release.reviewed')
            : step.label
      }}
    </li>
  </ol>
</template>
<style scoped>
.flow {
  display: flex;
  justify-content: space-between;
  list-style: none;
  margin: var(--space-sm) 0 var(--space-xl);
  padding: 0;
  position: relative;
  color: var(--rl-color-text-muted);
  font-size: var(--rl-font-size-sm);
}
.flow:before {
  content: '';
  position: absolute;
  inset: 10px 24px auto;
  border-top: 1px solid var(--rl-color-border);
}
.flow li {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  gap: 6px;
  max-width: 32%;
}
.marker {
  width: 21px;
  height: 21px;
  border-radius: 50%;
  background: var(--rl-color-bg);
  border: 1px solid var(--rl-color-border);
  display: grid;
  place-items: center;
  color: var(--rl-color-text-inverse);
  font-weight: 600;
}
.done {
  background: var(--rl-color-status-green);
  border: none;
}
.active {
  border: 2px solid var(--rl-color-accent);
}
.active::before {
  content: '';
  width: 9px;
  height: 9px;
  border-radius: 50%;
  background: var(--rl-color-accent);
}
.skipped {
  color: var(--rl-color-text-muted);
  border-style: dashed;
}
.flow li[aria-current] {
  font-weight: 600;
  color: var(--rl-color-text);
}
</style>

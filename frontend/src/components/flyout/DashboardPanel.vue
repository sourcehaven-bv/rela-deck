<script setup lang="ts">
import { defineAsyncComponent, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useFlyout } from '@/composables/useFlyout'
import { usePiles } from '@/composables/usePiles'
import NewPileDialog from '@/components/piles/NewPileDialog.vue'
import PilePanel from '@/components/piles/PilePanel.vue'
import RlButton from 'rela-components/components/common/RlButton.vue'

const DashboardView = defineAsyncComponent(() => import('@/views/DashboardView.vue'))
defineProps<{ name: string; title: string }>()
const { t } = useI18n()
const piles = usePiles()
const flyout = useFlyout()
const showPiles = ref(false)
const creating = ref(false)
const selected = ref('')

function switchTab(toPiles: boolean) {
  flyout.closeEntity()
  selected.value = ''
  showPiles.value = toPiles
}
</script>

<template>
  <div v-if="piles.available.value" class="panel-tabs">
    <button type="button" :aria-pressed="!showPiles" @click="switchTab(false)">{{ title }}</button>
    <button type="button" :aria-pressed="showPiles" @click="switchTab(true)">
      {{ t('nav.piles') }}
    </button>
  </div>
  <DashboardView v-if="!showPiles || !piles.available.value" :name="name" embedded />
  <div v-else class="personal-lists">
    <RlButton v-if="piles.writable.value" variant="secondary" @click="creating = true">
      {{ t('nav.newPile') }}
    </RlButton>
    <div v-for="pile in piles.piles.value" :key="pile.id">
      <button
        type="button"
        class="pile-row"
        :aria-expanded="selected === pile.id"
        @click="selected = selected === pile.id ? '' : pile.id"
      >
        <span>{{ pile.name }}</span><span>{{ pile.count }}</span>
      </button>
      <PilePanel v-if="selected === pile.id" :pile-id="pile.id" />
    </div>
    <NewPileDialog v-if="creating" @saved="selected = $event.id" @close="creating = false" />
  </div>
</template>

<style scoped>
.panel-tabs,
.personal-lists {
  display: flex;
  gap: var(--rl-space-3);
  padding: 0 var(--rl-space-4);
}
.personal-lists {
  flex-direction: column;
  padding-block: var(--rl-space-3);
}
.panel-tabs button,
.pile-row {
  color: var(--rl-color-text);
  background: transparent;
  cursor: pointer;
  border: none;
  border-bottom: 2px solid transparent;
  padding: var(--rl-space-3) 0;
  font: inherit;
}
.panel-tabs button[aria-pressed='true'],
.pile-row:hover,
.pile-row[aria-expanded='true'] {
  border-color: var(--rl-color-accent);
}
.pile-row {
  display: flex;
  width: 100%;
  justify-content: space-between;
  overflow-wrap: anywhere;
  gap: var(--rl-space-3);
}
</style>

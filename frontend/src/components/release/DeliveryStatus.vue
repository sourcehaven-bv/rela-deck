<script setup lang="ts">
import { watch, ref, onUnmounted } from 'vue'
import { useI18n } from 'vue-i18n'
import type { Entity } from '@/types'
import type { PublicationBinding } from '@/types/deck'
import { operationKey, delivery, receipt } from './delivery'
const props = defineProps<{ binding: PublicationBinding; id: string; live?: Entity }>()
const { t } = useI18n()
const result = ref<Awaited<ReturnType<typeof delivery>>>()
let serial = 0
async function refresh() {
  const ticket = ++serial
  const info = await receipt(props.binding)
  const status = await delivery(props.binding, info, props.binding.prefix + props.id, props.live)
  if (ticket === serial) result.value = status
}
watch(() => [props.id, props.live, props.binding], refresh, { immediate: true })
const timer = setInterval(refresh, 5000)
onUnmounted(() => {
  clearInterval(timer)
  serial++
})
</script>
<template>
  <div v-if="result" class="delivery" role="status">
    <strong>{{ t('release.siteState') }}</strong>
    <span v-if="result.state !== 'unknown'"
      >{{ result.online ? t('release.version', { number: result.online }) : t('release.offline') }}
      ·
    </span>
    <span :class="result.state">{{ t(operationKey('delivery_' + result.state)) }}</span>
    <small v-if="result.build" :title="result.release">{{
      t('release.build', { number: result.build })
    }}</small>
  </div>
</template>
<style scoped>
.delivery {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  margin: 15px 0;
  font-size: var(--rl-font-size-md);
}
small {
  margin-left: auto;
  color: var(--rl-color-text-muted);
}
.failed {
  color: var(--rl-color-danger);
}
.confirmed {
  color: var(--rl-color-status-green);
}
</style>

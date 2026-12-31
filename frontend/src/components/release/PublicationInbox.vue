<script setup lang="ts">
import { operationKey } from './delivery'
import { computed, ref, watch, onMounted, onUnmounted } from 'vue'
import { useI18n } from 'vue-i18n'
import RlButton from 'rela-components/components/common/RlButton.vue'
import { useSpaceStore } from '@/stores/space'
import { pageTabPath } from '@/utils/pageContext'
import { inspectPage, type Destination } from './operations'
import { releaseError } from './model'
const props = defineProps<{ dest: Destination; target?: { type: string; id: string } }>()
const { t } = useI18n()
const space = useSpaceStore()
const page = ref(1)
const filter = ref('')
const error = ref('')
const result = ref<Awaited<ReturnType<typeof inspectPage>>>()
const rows = computed(() => result.value?.rows ?? [])
const filters = computed(() => [...new Set(rows.value.flatMap((r) => r.reasons))])
const shown = computed(() =>
  rows.value.filter((r) => !filter.value || r.reasons.includes(filter.value))
)
let ticket = 0
async function refresh() {
  const serial = ++ticket
  try {
    const loaded = await inspectPage(props.dest, page.value, props.target)
    if (ticket !== serial) return
    result.value = loaded
    if (!filters.value.includes(filter.value)) filter.value = ''
    error.value = ''
  } catch (e) {
    if (serial === ticket) {
      error.value = releaseError(e)
      result.value = undefined
    }
  }
}
watch(
  () => [props.dest, props.target?.id, page.value],
  () => {
    result.value = undefined
    void refresh()
  },
  { immediate: true }
)
onMounted(() => window.addEventListener('focus', refresh))
onUnmounted(() => {
  ticket++
  window.removeEventListener('focus', refresh)
})
const path = (entity: string, tab: string) =>
  space.href(pageTabPath({ page: props.dest.release.page, entity, tab }))
</script>
<template>
  <section v-if="!target || rows.length || error" :class="{ compact: target }" class="inbox">
    <header>
      <h2>{{ target ? t('release.impact') : t('release.inbox') }}</h2>
      <RlButton size="sm" @click="refresh">{{ t('release.reload') }}</RlButton>
    </header>
    <p v-if="error" role="alert">{{ error }}</p>
    <template v-else-if="result">
      <p v-if="target">{{ t('release.impactNote', { count: result.total }) }}</p>
      <nav v-else>
        <RlButton
          v-for="f in filters"
          :key="f"
          :variant="filter === f ? 'primary' : 'secondary'"
          size="sm"
          @click="filter = filter === f ? '' : f"
          >{{ t(operationKey(f)) }} ·
          {{ rows.filter((r) => r.reasons.includes(f)).length }}</RlButton
        >
      </nav>
      <p v-if="!rows.length">{{ t('release.emptyInbox') }}</p>
      <article v-for="row in shown" :key="row.id">
        <div>
          <strong>{{ row.title }}</strong><small>{{ row.id }}</small>
        </div>
        <div>
          <span v-for="state in row.reasons" :key="state">{{ t(operationKey(state)) }}</span>
          <small v-if="row.changes.length">{{ row.changes.join(', ') }}</small>
          <small v-if="target">{{ row.policies.map((k) => t(operationKey(k))).join(' · ') }}</small>
        </div>
        <RouterLink
          :to="
            path(
              row.id,
              row.reasons.includes('needsReview') ? dest.release.editor || dest.tab : dest.tab
            )
          "
          >{{ t(row.reasons.includes('needsReview') ? 'release.openRecord' : 'release.openSite') }}
        </RouterLink>
      </article>
      <footer v-if="result.total > 50">
        <RlButton :disabled="page === 1" @click="page--">{{ t('release.previous') }}</RlButton>
        {{ page }} / {{ Math.ceil(result.total / 50) }}
        <RlButton :disabled="page * 50 >= result.total" @click="page++">{{
          t('release.nextPage')
        }}</RlButton>
      </footer>
    </template>
  </section>
</template>
<style scoped>
.inbox {
  padding: 24px;
  max-width: 1180px;
  margin: 0 auto;
  width: 100%;
  overflow: auto;
}
.compact {
  background: var(--rl-color-bg-hover);
  padding: 16px;
  border-radius: 10px;
  margin-bottom: 16px;
  max-height: 300px;
}
header,
nav,
footer {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
  margin-bottom: 16px;
}
header {
  justify-content: space-between;
}
h2 {
  font-size: var(--rl-font-size-xl);
  margin: 0;
}
.compact h2 {
  font-size: 16px;
}
article {
  border-top: 1px solid var(--rl-color-border);
  padding: 16px 0;
  display: grid;
  grid-template-columns: 1fr 1.2fr auto;
  gap: 12px;
  align-items: center;
  font-size: var(--rl-font-size-md);
}
small {
  display: block;
  color: var(--rl-color-text-muted);
  margin-top: 5px;
}
span {
  display: inline-block;
  background: var(--rl-color-info-bg);
  color: var(--rl-color-info-fg);
  padding: 4px 8px;
  border-radius: 6px;
  margin: 2px;
}
a {
  color: var(--rl-color-accent);
  font-weight: 600;
}
@media (max-width: 850px) {
  article {
    grid-template-columns: 1fr;
  }
}
</style>

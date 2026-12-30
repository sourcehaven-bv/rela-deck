<script setup lang="ts">
/**
 * The detail screen of one entity. When an entity page of the type sets
 * `replaces_detail` and serves this reader its detail tab, the screen opens
 * that tab instead, so every link to the entity lands on the page
 * (TKT-PUIG4HD). The query goes along, so `?world=` and list context stay.
 * `?plain=1` keeps the plain screen. Until the sidebar has loaded the
 * screen waits, at most [sidebarWaitMs], so a cold load does not flash the
 * plain screen; a sidebar that fails to load must not leave it blank.
 */
import { defineAsyncComponent, computed, onBeforeUnmount, ref, watchEffect } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import EntityDetail from '@/components/entity/EntityDetail.vue'
import { useSchemaStore } from '@/stores/schema'
import { usePageStore } from '@/stores/pages'
import { useSpaceStore } from '@/stores/space'
import { pageTabPath } from '@/utils/pageContext'

const props = defineProps<{
  type: string
  id: string
}>()

const route = useRoute()
const router = useRouter()
const pageStore = usePageStore()
const spaceStore = useSpaceStore()

const sidebarWaitMs = 1500
const waited = ref(false)
const timer = setTimeout(() => (waited.value = true), sidebarWaitMs)
onBeforeUnmount(() => clearTimeout(timer))
const ready = computed(() => pageStore.loaded || waited.value)

const schema = useSchemaStore()
const ReleaseLink = defineAsyncComponent(() => import('@/components/release/ReleaseLink.vue'))
const releasePage = computed(() => {
  if (route.query.plain === '1') return undefined
  const targets = []
  for (const [type, { release }] of Object.entries(schema.deck.entity_pages ?? {})) {
    const review = release?.review
    if (
      release &&
      review &&
      props.type === review.requests &&
      pageStore.pages[release.page]?.tabs.some((t) => t.id === review.tab)
    )
      targets.push({ type, page: release.page, review })
  }
  return targets.length ? { targets } : undefined
})

const detailPath = computed(() => {
  if (route.query.plain === '1') return undefined
  for (const [page, cfg] of Object.entries(pageStore.pages)) {
    if (cfg.entity_type !== props.type) continue
    const release = schema.deck.entity_pages?.[props.type]?.release
    const tab = release?.review?.tab
    if (
      release?.page === page &&
      tab &&
      !cfg.tabs.some((t) => t.id === release.editor) &&
      cfg.tabs.some((t) => t.id === tab)
    )
      return spaceStore.href(pageTabPath({ page, tab, entity: props.id }))
    if (!cfg.replaces_detail) continue
    const detail = cfg.tabs.find((t) => t.view === 'detail')
    if (detail) return spaceStore.href(pageTabPath({ page, tab: detail.id, entity: props.id }))
  }
  return undefined
})

watchEffect(() => {
  if (detailPath.value) void router.replace({ path: detailPath.value, query: route.query })
})
</script>

<template>
  <ReleaseLink
    v-if="ready && releasePage"
    :id="id"
    :key="type + id"
    v-bind="releasePage"
    :type="type"
  />
  <EntityDetail v-else-if="ready && !detailPath" :entity-type="type" :entity-id="id" names-tab />
</template>

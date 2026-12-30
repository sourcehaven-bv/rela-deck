<script setup lang="ts">
import EntityList from '@/components/lists/EntityList.vue'
import type { PageScope } from '@/types'

import { computed, defineAsyncComponent } from 'vue'
import { useSchemaStore } from '@/stores/schema'
import { destinations } from '@/components/release/operations'
const PublicationInbox = defineAsyncComponent(
  () => import('@/components/release/PublicationInbox.vue')
)
const schema = useSchemaStore()
const inbox = computed(() => destinations(schema.deck).find((d) => d.binding.inbox === props.id))
const props = defineProps<{
  id: string
  pageScope?: PageScope
}>()
</script>

<template>
  <PublicationInbox v-if="inbox && !pageScope" :dest="inbox" />
  <EntityList v-else :list-id="id" :page-scope="pageScope" />
</template>

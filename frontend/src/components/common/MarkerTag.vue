<script setup lang="ts">
/**
 * An entity named as a tag, shown with its marker. Without a marker the tag
 * is neutral. The name is always written out, so the marker is never the
 * only way to tell two entities apart.
 */
import { computed } from 'vue'
import Badge from '@/components/ui/Badge.vue'
import { useMarker } from '@/composables/useMarker'
import type { Entity } from '@/types'

const props = defineProps<{ entity?: Entity; text: string }>()

const { markerFor } = useMarker()
const marker = computed(() => markerFor(props.entity))
</script>

<template>
  <Badge
    class="marker-tag"
    :value="marker?.value ?? ''"
    :property="marker?.property"
    :entity-type="marker?.entityType"
    :text="text"
    :title="text"
  />
</template>

<style scoped>
.marker-tag.marker-tag {
  display: inline-block;
  min-width: 0;
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>

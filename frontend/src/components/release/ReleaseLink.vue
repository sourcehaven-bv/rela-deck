<script setup lang="ts">
import type { ReviewBinding } from '@/types/deck'
import { ref, onMounted, onUnmounted } from 'vue'
import { useRouter } from 'vue-router'
import { getEntity } from '@/api/entities'
import { getErrorMessage } from '@/api/errors'
import { usePiles } from '@/composables/usePiles'
import { useSpaceStore } from '@/stores/space'
import { pageTabPath } from '@/utils/pageContext'
import { t } from '@/i18n'
const props = defineProps<{
  type: string
  id: string
  targets: Array<{ type: string; page: string; review: ReviewBinding }>
}>()
const router = useRouter()
const space = useSpaceStore()
const piles = usePiles()
const error = ref('')
const controller = new AbortController()
onUnmounted(() => controller.abort())
onMounted(async () => {
  try {
    const row = await getEntity(props.type, props.id, undefined, controller.signal)
    const typed = props.targets.filter(
      ({ review }) => review.record_type && row.properties[review.record_type]
    )
    const matches = typed.length
      ? typed.filter(
          ({ review, type }) => review.record_type && row.properties[review.record_type] === type
        )
      : props.targets.filter(({ review }) => !review.record_type)
    if (matches.length !== 1) throw Error(t('release.invalid'))
    const { page, review } = matches[0]
    const record = row.properties[review.record]
    const number = row.properties[review.number]
    if (typeof record !== 'string' || !Number.isSafeInteger(number))
      throw Error(t('release.invalid'))
    if (controller.signal.aborted) return
    void piles.markOpened(row.id)
    await router.replace({
      path: space.href(pageTabPath({ page, entity: record, tab: review.tab })),
      query: { version: String(number) },
    })
  } catch (e) {
    error.value = getErrorMessage(e)
  }
})
</script>
<template>
  <p v-if="error" role="alert">{{ error }}</p>
</template>

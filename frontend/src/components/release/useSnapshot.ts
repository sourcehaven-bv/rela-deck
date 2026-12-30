import { ref, watch } from 'vue'
import type { Entity } from '@/types'
import { releaseError, type Workflow } from './model'

/** Only the last selection may populate the reader when requests finish out of order. */
export function useSnapshot(flow: Workflow, selected: () => number) {
  const row = ref<Entity>()
  const loading = ref(false)
  const error = ref('')
  watch(
    selected,
    async (number, _, cleanup) => {
      let current = true
      cleanup(() => {
        current = false
      })
      row.value = undefined
      error.value = ''
      loading.value = number > 0
      if (!loading.value) return
      try {
        const snapshot = await flow.read(number)
        if (current) row.value = snapshot
      } catch (e) {
        if (current) error.value = releaseError(e)
      } finally {
        if (current) loading.value = false
      }
    },
    { immediate: true }
  )
  return { row, error, loading }
}

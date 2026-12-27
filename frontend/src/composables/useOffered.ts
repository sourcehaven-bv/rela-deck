import { ref } from 'vue'
import { useRoute } from 'vue-router'
import { getSidebar } from '@/api'
import { useNavigationStore } from '@/stores/navigation'
import { useSchemaStore } from '@/stores/schema'
import { spaceOf } from '@/utils/spacePath'

/**
 * Reads what this person may create and open, for a page without the sidebar
 * and for a retry after the sidebar failed to load.
 */
export function useOffered() {
  const route = useRoute()
  const schemaStore = useSchemaStore()
  const navigation = useNavigationStore()
  const loading = ref(false)

  async function load(): Promise<void> {
    if (loading.value) return
    loading.value = true
    try {
      const data = await getSidebar(spaceOf(route.path))
      schemaStore.setInlineCreate(data.inline_create ?? {})
      navigation.set(data.navigation)
    } catch {
      navigation.fail()
    } finally {
      loading.value = false
    }
  }

  return { load, loading }
}

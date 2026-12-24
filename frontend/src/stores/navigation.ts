import { defineStore } from 'pinia'
import { ref, shallowRef } from 'vue'
import type { SidebarGroup } from '@/types'

/**
 * The navigation `/_sidebar` last sent this person, for readers outside the
 * sidebar. `loaded` tells "nothing offered" apart from "not answered yet", and
 * `failed` that the first load gave no answer. A later failure keeps the last answer.
 */
export const useNavigationStore = defineStore('navigation', () => {
  const groups = shallowRef<SidebarGroup[]>([])
  const loaded = ref(false)
  const failed = ref(false)

  function set(navigation: SidebarGroup[]): void {
    groups.value = navigation
    loaded.value = true
    failed.value = false
  }

  function fail(): void {
    failed.value = !loaded.value
  }

  return { groups, loaded, failed, set, fail }
})

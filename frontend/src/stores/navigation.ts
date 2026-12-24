import { defineStore } from 'pinia'
import { ref, shallowRef } from 'vue'
import type { SidebarGroup } from '@/types'

/**
 * The navigation `/_sidebar` last sent this person, for readers outside the
 * sidebar. `loaded` tells "nothing offered" apart from "not answered yet"; a
 * failed first load sets it too.
 */
export const useNavigationStore = defineStore('navigation', () => {
  const groups = shallowRef<SidebarGroup[]>([])
  const loaded = ref(false)

  function set(navigation: SidebarGroup[]): void {
    groups.value = navigation
    loaded.value = true
  }

  function fail(): void {
    loaded.value = true
  }

  return { groups, loaded, set, fail }
})

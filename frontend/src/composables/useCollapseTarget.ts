import { computed, type ComputedRef } from 'vue'
import { useRoute, useRouter, type LocationQuery, type RouteLocationRaw } from 'vue-router'
import { useBackTarget } from '@/composables/useBackTarget'
import { useSchemaStore } from '@/stores/schema'
import { useSpaceStore } from '@/stores/space'
import { refBareId } from '@/utils/entityRef'

/** The routes that open an entity in the side panel from `?selected=<id>`. */
const PANEL_ROUTES = new Set(['list', 'kanban', 'page', 'entity-page', 'search', 'sankey'])

/** Routes that are a step within the work on this entity, not where it began. */
const PASSING_ROUTES = new Set([
  'form-create',
  'form-edit',
  'history',
  'relation-history',
  'not-found',
])

/** What an entity link adds to a view's query, and the view itself lacks. */
const LINK_KEYS = new Set(['from', 'from_page', 'return_to', 'scope', 'plain'])

/**
 * Where "collapse" on a full entity page leads: the view the reader came
 * from, with the entity open in its side panel if that view has one.
 *
 * In order: `?return_to`, the previous page if it has a side panel, the list,
 * search or page tab the link names, any other previous page, and the first
 * list of the type. Null when none exists.
 */
export function useCollapseTarget(
  entityType: () => string,
  entityId: () => string
): ComputedRef<RouteLocationRaw | null> {
  const route = useRoute()
  const router = useRouter()
  const schemaStore = useSchemaStore()
  const spaceStore = useSpaceStore()
  const backTarget = useBackTarget()

  function withPanel(path: string, query: LocationQuery): RouteLocationRaw {
    return { path, query: { ...query, selected: refBareId(entityId()) } }
  }

  function linkedView(): RouteLocationRaw | null {
    const { from } = route.query
    const kept = Object.fromEntries(
      Object.entries(route.query).filter(([key]) => !LINK_KEYS.has(key))
    )
    if (backTarget.value?.labelHint?.kind === 'page') return withPanel(backTarget.value.to, kept)
    if (from === 'search') return withPanel('/search', kept)
    if (typeof from !== 'string' || !schemaStore.getList(from)) return null
    return withPanel(`/list/${from}`, kept)
  }

  return computed(() => {
    // why: history.state is not reactive; the route changes right after it.
    void route.fullPath
    const back: unknown = window.history.state?.back
    const previous = typeof back === 'string' ? router.resolve(back) : null
    const name = String(previous?.name ?? '')

    if (backTarget.value && !backTarget.value.labelHint) return backTarget.value.to
    if (previous && PANEL_ROUTES.has(name)) return withPanel(previous.path, previous.query)
    const linked = linkedView()
    if (linked) return linked
    if (previous?.name && !PASSING_ROUTES.has(name) && previous.path !== route.path) {
      return previous.fullPath
    }
    const listId = schemaStore.findListIdForEntityType(entityType())
    return listId ? withPanel(spaceStore.href(`/list/${listId}`), {}) : null
  })
}

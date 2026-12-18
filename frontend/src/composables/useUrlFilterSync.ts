/**
 * Bidirectional sync between Vue Router query params and a FilterState ref
 * (plus an optional free-text `q` ref).
 *
 * - On setup, seeds the filter state from the current URL synchronously (so the
 *   first list fetch already includes URL-supplied filters — no second fetch).
 * - `writeToQuery` is the only way callers should mutate the state; it updates
 *   the URL via `router.replace` (no history entry per keystroke) and records a
 *   signature so the route watcher can ignore the echo.
 * - The route watcher reacts to external navigation (back/forward, deep links)
 *   and re-reads from the query when the change isn't our own write. The
 *   signature comparison is self-healing: even if a write fails or the user's
 *   change collides with a static filter, the next external nav resets it.
 * - Static filters lock a property unless a declared control can send
 *   a separate condition alongside the configured filter.
 *
 * `q` is treated separately from FilterState because it isn't a property
 * filter — it's a free-text query that hits the searcher. It rides the same
 * URL/echo mechanism so a single watcher can drive a single fetch when both
 * change in the same tick.
 */
import { ref, watch, readonly, type Ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {
  parseFilterQueryParams,
  buildQueryWithFilters,
  stringifyFilterQuery,
} from '@/utils/filters'
import type { FilterState } from '@/types/filters'

export interface UseUrlFilterSyncOptions {
  /**
   * Properties already pinned by static `filters:` config. URL filters for
   * these properties are ignored (with a console warning) so users can't
   * silently override the list's intended scope.
   */
  staticFilterProperties: () => Set<string>
  allowControl?: (property: string, operator?: string) => boolean
}

function readQParam(value: unknown): string {
  if (typeof value === 'string') return value
  if (Array.isArray(value)) {
    const last = value[value.length - 1]
    return typeof last === 'string' ? last : ''
  }
  return ''
}

export function useUrlFilterSync(opts: UseUrlFilterSyncOptions) {
  const route = useRoute()
  const router = useRouter()
  const filters = ref<FilterState>({})
  const q = ref<string>('')

  // Signature of the most recent query we wrote ourselves. Used to ignore the
  // immediate route watcher echo from our own router.replace call.
  let lastWrittenSig = ''

  function readFromQuery() {
    const fromUrl = parseFilterQueryParams(route.query)
    const blocked = opts.staticFilterProperties()
    for (const prop of Object.keys(fromUrl)) {
      if (blocked.has(prop) && !opts.allowControl?.(prop, fromUrl[prop]?.op)) {
        console.warn(
          `useUrlFilterSync: URL filter for "${prop}" ignored ` +
            `(property is locked by a static \`filters:\` entry in app.yaml; ` +
            `the whole property is locked unless a control can add a separate condition)`,
        )
        delete fromUrl[prop]
      }
    }
    filters.value = fromUrl
    q.value = readQParam(route.query.q)
  }

  // Seed synchronously so the caller's first fetch sees URL filters.
  readFromQuery()

  function writeToQuery(newFilters: FilterState, newQ?: string) {
    filters.value = newFilters
    const baseQuery = buildQueryWithFilters(route.query, newFilters)
    if (newQ !== undefined) {
      q.value = newQ
      if (newQ === '') {
        delete baseQuery.q
      } else {
        baseQuery.q = newQ
      }
    }
    lastWrittenSig = stringifyFilterQuery(baseQuery)
    router.replace({ query: baseQuery })
  }

  // React to external navigation (back/forward, deep links). Self-writes are
  // detected via signature comparison and skipped.
  watch(
    () => route.query,
    (newQuery) => {
      if (stringifyFilterQuery(newQuery) === lastWrittenSig) return
      readFromQuery()
    },
  )

  // Returning q as a readonly ref enforces the invariant: the only
  // sanctioned write path is writeToQuery, which keeps the URL and the
  // local mirror in lockstep. A direct q.value mutation would silently
  // diverge from the URL until the next route change.
  return {
    filters,
    q: readonly(q) as Readonly<Ref<string>>,
    writeToQuery,
    readFromQuery,
  }
}

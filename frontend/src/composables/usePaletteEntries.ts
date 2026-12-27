import { computed, ref, toValue, watch, type MaybeRefOrGetter } from 'vue'
import { t } from '@/i18n'
import { useEntitiesStore } from '@/stores/entities'
import { useNavigationStore } from '@/stores/navigation'
import { useSchemaStore } from '@/stores/schema'
import { useSpaceStore } from '@/stores/space'
import type { SidebarItem } from '@/types'
import { safeInternalHref } from '@/utils/openIntent'
import type { RowlessAction } from './useActionRunner'
import type { CaptureTarget } from './useQuickCapture'
import { offeredActions } from './useToolbarActions'

/** One thing the palette offers besides a found item. */
export interface PaletteEntry {
  /** Stable while the text changes, so the highlight can follow it. */
  key: string
  label: string
  /** Short text beside the label: a prefix or a sidebar group. */
  detail?: string
  href?: string
  target?: CaptureTarget
  action?: RowlessAction
}

export interface PaletteGroup {
  key: string
  label: string
  entries: PaletteEntry[]
}

/** Rows shown per group, so a long menu does not push the found items away. */
export const MAX_PER_GROUP = 8

const LIST_PATH = /^\/list\/([^/?#]+)/

/** Whether every word of `query` starts a word of `text`, ignoring case. */
export function matchesWords(text: string, query: string): boolean {
  const words = text.toLowerCase().split(/[^\p{L}\p{N}]+/u)
  return query
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .every((q) => words.some((word) => word.startsWith(q)))
}

/**
 * The New, Lists, Pages and Actions groups that match the typed text.
 *
 * Lists and pages are the entries of this person's sidebar. Actions are the
 * `toolbar_actions` of those lists. One row of each list's type is read while
 * `enabled`, and only an action the response offers is shown. A failed read
 * offers none.
 */
export function usePaletteEntries(options: {
  query: MaybeRefOrGetter<string>
  targets: MaybeRefOrGetter<readonly CaptureTarget[]>
  enabled: MaybeRefOrGetter<boolean>
  world: MaybeRefOrGetter<string | undefined>
}) {
  const navigation = useNavigationStore()
  const schemaStore = useSchemaStore()
  const spaceStore = useSpaceStore()
  const entitiesStore = useEntitiesStore()

  const links = computed(() => {
    const seen = new Set<string>()
    const lists: (PaletteEntry & { list: string })[] = []
    const pages: PaletteEntry[] = []
    for (const group of navigation.groups) {
      for (const item of group.items) {
        const href = linkOf(item)
        if (!href || seen.has(href)) continue
        seen.add(href)
        const entry = { label: item.label, detail: group.group, href: spaceStore.href(href) }
        const list = LIST_PATH.exec(href)?.[1]
        if (list) lists.push({ ...entry, key: `list-${href}`, list })
        else pages.push({ ...entry, key: `page-${href}` })
      }
    }
    return { lists, pages }
  })

  const actionTypes = computed(() => {
    const byType = new Map<string, Set<string>>()
    for (const { list } of links.value.lists) {
      const config = schemaStore.getList(list)
      if (!config?.entity || !config.toolbar_actions?.length) continue
      const ids = byType.get(config.entity) ?? new Set<string>()
      for (const id of config.toolbar_actions) ids.add(id)
      byType.set(config.entity, ids)
    }
    return byType
  })

  const offered = ref<Record<string, Record<string, boolean> | undefined>>({})

  watch(
    () => (toValue(options.enabled) ? [toValue(options.world), actionTypes.value] : undefined),
    (_value, _old, onCleanup) => {
      if (!toValue(options.enabled)) return
      const abort = new AbortController()
      onCleanup(() => abort.abort())
      offered.value = {}
      for (const type of actionTypes.value.keys()) void readOffered(type, abort.signal)
    },
    { immediate: true }
  )

  async function readOffered(type: string, signal: AbortSignal): Promise<void> {
    const world = toValue(options.world)
    try {
      const page = await entitiesStore.fetchList(
        type,
        { per_page: 1, ...(world && { world }) },
        signal
      )
      if (!signal.aborted) offered.value[type] = page._actions
    } catch {
      if (!signal.aborted) offered.value[type] = undefined
    }
  }

  const actions = computed<PaletteEntry[]>(() => {
    const byId = new Map<string, PaletteEntry>()
    for (const [type, ids] of actionTypes.value) {
      for (const action of offeredActions([...ids], schemaStore.getAction, offered.value[type])) {
        byId.set(action.id, { key: `action-${action.id}`, label: action.label, action })
      }
    }
    return [...byId.values()]
  })

  const news = computed(() =>
    toValue(options.targets).map((target) => newEntry(target, toValue(options.world)))
  )

  return computed<PaletteGroup[]>(() => {
    if (!toValue(options.enabled)) return []
    const query = toValue(options.query).trim()
    const groups = [{ key: 'new', label: t('palette.group.new'), entries: news.value }]
    if (query) {
      groups.push(
        { key: 'lists', label: t('palette.group.lists'), entries: links.value.lists },
        { key: 'pages', label: t('palette.group.pages'), entries: links.value.pages },
        { key: 'actions', label: t('palette.group.actions'), entries: actions.value }
      )
    }
    return groups
      .map((group) => ({ ...group, entries: matching(group.entries, query) }))
      .filter((group) => group.entries.length > 0)
  })
}

function matching(entries: PaletteEntry[], query: string): PaletteEntry[] {
  return entries
    .filter((e) => matchesWords(e.target ? `${e.label} ${e.target.prefix}` : e.label, query))
    .slice(0, MAX_PER_GROUP)
}

/** The in-app path of a sidebar entry that opens a page, if it is one. */
function linkOf(item: SidebarItem): string | undefined {
  if (!item.label || !item.href || item.action || item.pile) return undefined
  return safeInternalHref(item.href) ? item.href : undefined
}

/**
 * The palette row that opens the full form of `target`, or creates `text`. Its
 * link carries the world, so a new tab creates in the same one.
 */
export function newEntry(
  target: CaptureTarget,
  world: string | undefined,
  text?: string
): PaletteEntry {
  const query = new URLSearchParams({ new: target.key, ...(world && { world }) })
  return {
    key: `new-${target.key}`,
    label:
      text && target.textProperty
        ? t('palette.create', { type: target.label, title: text })
        : t('form.newOfType', { type: target.label }),
    detail: target.prefix ? `${target.prefix}:` : undefined,
    href: `/quick?${query}`,
    target,
  }
}

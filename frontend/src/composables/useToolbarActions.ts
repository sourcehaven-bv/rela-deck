import { computed, toValue, type MaybeRefOrGetter } from 'vue'
import { useSchemaStore } from '@/stores'
import { useActionRunner, type RowlessAction } from './useActionRunner'

/**
 * The buttons a list's `toolbar_actions:` puts in its page header, and the
 * click handler that runs one.
 *
 * A button shows only when the list response carries
 * `_actions['action:<id>'] === true`. The server emits that key for an
 * action whose `permission:` the user holds; absence means "not offered",
 * the detail-page action rule, so the SPA evaluates nothing itself.
 *
 * `onDone` runs after an action without a redirect, so the list can refetch
 * what the script created.
 */
export function useToolbarActions(
  listId: MaybeRefOrGetter<string>,
  collectionActions: MaybeRefOrGetter<Record<string, boolean> | undefined>,
  onDone: () => void
) {
  const schemaStore = useSchemaStore()
  const { busy, run } = useActionRunner(onDone)

  const buttons = computed<RowlessAction[]>(() =>
    offeredActions(
      schemaStore.getList(toValue(listId))?.toolbar_actions ?? [],
      schemaStore.getAction,
      toValue(collectionActions)
    )
  )

  return { buttons, busy, run }
}

/** The actions among `ids` that a list response offers this person. */
export function offeredActions(
  ids: readonly string[],
  getAction: (id: string) => RowlessAction['config'] | undefined,
  collectionActions: Record<string, boolean> | undefined
): RowlessAction[] {
  return ids.flatMap((id) => {
    const config = getAction(id)
    if (!config || collectionActions?.[`action:${id}`] !== true) return []
    return [{ id, label: config.label || id, config }]
  })
}

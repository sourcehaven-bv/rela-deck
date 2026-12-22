import type { ChecklistConfig, DashboardCardEntry } from '@/types'

/**
 * The `ui.deck.checklists:` entry for `card` on dashboard `name` (absent for
 * the default one), or undefined for an ordinary table. A card of an entity
 * dashboard counts for one entity, which the list read behind a checklist
 * cannot, so it stays a table.
 */
export function checklistFor(
  checklists: ChecklistConfig[] | undefined,
  name: string | undefined,
  card: DashboardCardEntry
): ChecklistConfig | undefined {
  if (card.display !== 'table' || !card.list || card.scope) return undefined
  return checklists?.find((c) => c.list === card.list && (c.dashboard ?? '') === (name ?? ''))
}

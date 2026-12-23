import type { PropertyDef } from '@/types'

/** Whether a property shows its files as cards. An image property shows a preview instead. */
export function showsFileCards(def: PropertyDef | undefined): boolean {
  return def?.type === 'file' && def.display?.image !== true
}

/** The heading of a file field: its label, and the number of files when there are any. */
export function fileFieldLabel(label: string, count: number): string {
  return count > 0 ? `${label} · ${count}` : label
}

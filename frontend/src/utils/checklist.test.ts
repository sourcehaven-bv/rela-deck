import { describe, it, expect } from 'vitest'
import type { ChecklistConfig, DashboardCardEntry } from '@/types'
import { checklistFor } from './checklist'

const card = (over: Partial<DashboardCardEntry> = {}): DashboardCardEntry => ({
  title: 'Mine',
  list: 'tasks',
  display: 'table',
  index: 0,
  ...over,
})
const named: ChecklistConfig = { dashboard: 'mine', list: 'tasks', property: 's', done: 'd' }
const standard: ChecklistConfig = { list: 'tasks', property: 's', done: 'e' }

describe('checklistFor', () => {
  it.each<[string, string | undefined, Partial<DashboardCardEntry>, ChecklistConfig | undefined]>([
    ['a named dashboard', 'mine', {}, named],
    ['the default dashboard', undefined, {}, standard],
    ['another dashboard', 'other', {}, undefined],
    ['another list', 'mine', { list: 'bugs' }, undefined],
    ['a count card', 'mine', { display: 'count' }, undefined],
    ['a card of an entity dashboard', 'mine', { scope: { relation: 'has' } }, undefined],
  ])('answers for %s', (_name, dashboard, over, want) => {
    expect(checklistFor([named, standard], dashboard, card(over))).toBe(want)
  })

  it('answers undefined without settings', () => {
    expect(checklistFor(undefined, 'mine', card())).toBeUndefined()
  })
})

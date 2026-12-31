import { describe, expect, it, vi, beforeEach } from 'vitest'
import type { Entity } from '@/types'
import { createEntity, getEntity, listAllEntities, updateEntity } from '@/api/entities'
import { invokeCopy } from '@/api/copies'
import { listVersions, getVersion } from '@/api/history'
import {
  destination,
  encodeSelection,
  selectionKeys,
  publicGroups,
  selectedKeys,
  groupsFrom,
  projectFields,
  readFields,
  records,
  workflow,
} from './model'

vi.mock('@/api/entities', () => ({
  createEntity: vi.fn(),
  getEntity: vi.fn(),
  listAllEntities: vi.fn(),
  updateEntity: vi.fn(),
}))
vi.mock('@/api/history', () => ({ listVersions: vi.fn(), getVersion: vi.fn() }))
vi.mock('@/api/copies', () => ({ invokeCopy: vi.fn() }))
vi.mock('@/i18n', () => ({ t: (key: string) => key }))

const draft: Entity = {
  type: 'record',
  id: 'R-3',
  properties: {
    title: 'Title',
    internal: 'Private',
    zero: 0,
    flag: false,
    empty: ' ',
    date: '2027-01-02T00:00:00Z',
  },
}
const groups = groupsFrom([
  {
    display: 'properties',
    sectionId: 'main',
    heading: 'Main',
    isEmpty: false,
    isGrouped: false,
    hasContent: false,
    fields: [
      { property: 'title', label: 'Name' },
      { property: 'internal', label: 'Secret', inaccessible: true },
      { relation: 'other', label: 'Hidden' },
      ...['zero', 'flag', 'empty', 'date'].map((property) => ({ property, label: property })),
    ],
  },
])
const config = {
  page: 'record',
  editor: 'write',
  versions: {
    draft: 'working',
    review: 'submitted',
    approved: 'final',
    number: 'edition',
    snapshot: 'submit',
    approve: 'adopt',
  },
}
const releases = workflow(draft.type, draft.id, config)
const publication = {
  entity: 'record_publication',
  relation: 'publishes',
  prefix: 'PUB-',
  world: 'external',
  selection: 'selection',
  published: 'online',
  online: 'live',
  state: 'state',
  payload: 'payload',
  record: 'record',
  number: 'number',
  title: 'Website',
  publish: 'record_publish',
  withdraw: 'record_withdraw',
  fields: [
    { property: 'title', required: true },
    { property: 'flag', default: true },
  ],
}
const flow = destination(draft.type, draft.id, publication)
function offers(...names: string[]) {
  return names.map((name) => ({ name, label: name, targetFace: 'other', allowed: true }))
}

const proposal = projectFields(groups, draft, new Set(['title']))
const selection: Entity = {
  type: 'record_publication',
  _copies: offers('record_publish', 'record_withdraw'),
  id: 'PUB-R-3',
  properties: { number: 1, record: 'R-3', payload: JSON.stringify(proposal), state: 'selection' },
  _versions: { properties: { number: 'n', payload: 'p' } },
}
beforeEach(() => {
  vi.resetAllMocks()
})
describe('release page', () => {
  it('submits an atomic snapshot with the last sequence and no draft write or polling', async () => {
    const flow = workflow(draft.type, draft.id, {
      ...config,
      versions: { ...config.versions, atomic: true },
    })
    vi.mocked(invokeCopy).mockResolvedValueOnce({
      definition: 'submit',
      entityId: draft.id,
      face: 'submitted',
      created: false,
      sequence: 4,
      version: 6,
    })
    await flow.snapshot(4)
    expect(invokeCopy).toHaveBeenCalledWith('submit', draft.id, undefined, { expected_sequence: 3 })
    expect(flow.revision(4)).toBe(6)
    expect(updateEntity).not.toHaveBeenCalled()
    expect(listVersions).not.toHaveBeenCalled()
  })
  it('stores only keys for projected selections and reads previous proposals', () => {
    const binding = { ...publication, projection: true }
    const payload = encodeSelection(binding, proposal)
    expect(JSON.parse(payload)).toEqual(['title'])
    expect(selectionKeys({ ...selection, properties: { payload } }, binding)).toEqual(['title'])
    expect(selectionKeys(selection, binding)).toEqual(['title'])
  })

  it('excludes inaccessible, absent and unselected fields by default', () => {
    expect(proposal).toEqual([{ key: 'title', label: 'Name', value: 'Title' }])
    expect(projectFields(groups, draft, new Set())).toEqual([])
    expect(
      projectFields(groups, draft, new Set(Object.keys(draft.properties))).map((f) => f.value)
    ).toEqual(['Title', '0', 'false', '2027-01-02'])
  })
  it('rejects malformed stored selections', () => {
    expect(readFields(selection, 'payload')).toEqual(proposal)
    expect(() => readFields({ ...selection, properties: { payload: '[{}]' } }, 'payload')).toThrow()
  })
  it('uses the original record and a declared copy for snapshots', async () => {
    vi.mocked(getEntity).mockResolvedValue({ ...draft, _copies: offers('submit') })
    vi.mocked(listVersions).mockResolvedValue({
      face: 'submitted',
      versions: [
        {
          version: 7,
          op: 'update',
          type: 'record',
          created_at: '',
          principal: { user: '', tool: '' },
        },
      ],
      worldFaceAbsent: false,
    })
    await releases.snapshot(7)
    expect(updateEntity).toHaveBeenCalledWith('record', 'R-3@working', {
      properties: { edition: 7 },
    })
    expect(invokeCopy).toHaveBeenCalledWith('submit', 'R-3')
    expect(listVersions).toHaveBeenCalledWith('record', 'R-3@submitted')
    expect(createEntity).not.toHaveBeenCalled()
  })
  it('rejects stale approvals and mismatched version numbers', async () => {
    const row = { ...draft, properties: { edition: 8 }, _copies: offers('adopt') }
    vi.mocked(getEntity).mockResolvedValue(row)
    await expect(releases.approve(7)).rejects.toThrow()
    expect(invokeCopy).not.toHaveBeenCalled()
    vi.mocked(getVersion).mockResolvedValue({
      id: draft.id,
      version: 7,
      op: 'update',
      created_at: '',
      principal: { user: '', tool: '' },
      entity: row,
    })
    await expect(releases.read(7)).rejects.toThrow()
    await releases.approve(8)
    expect(invokeCopy).toHaveBeenCalledWith('adopt', 'R-3')
  })
  it('checks a separate offer for direct finalization and pins the edition', async () => {
    const direct = workflow(draft.type, draft.id, {
      ...config,
      versions: { ...config.versions, atomic: true, approve_without_review: 'direct' },
    })
    const row = { ...draft, properties: { edition: 8 }, _copies: offers('adopt') }
    vi.mocked(getEntity).mockResolvedValue(row)
    await expect(direct.approve(8, true)).rejects.toThrow()
    expect(invokeCopy).not.toHaveBeenCalled()
    vi.mocked(getEntity).mockResolvedValue({ ...row, _copies: offers('direct') })
    await direct.approve(8, true)
    expect(invokeCopy).toHaveBeenCalledWith('direct', 'R-3', undefined, { expected_sequence: 8 })
  })
  it('limits publication to the operator list and applies defaults only on first use', () => {
    expect(publicGroups(groups, publication)[0]?.fields.map((f) => f.property)).toEqual([
      'title',
      'flag',
    ])
    expect([...selectedKeys(publication)]).toEqual(['title', 'flag'])
    expect([...selectedKeys(publication, { ...selection, properties: { payload: '[]' } })]).toEqual(
      ['title']
    )
  })
  it('refuses an unlisted field even if the caller bypassed the picker', async () => {
    await expect(
      flow.saveSelection(selection, 2, [{ key: 'internal', label: 'Internal', value: 'X' }])
    ).rejects.toThrow()
    expect(updateEntity).not.toHaveBeenCalled()
  })
  it('refuses truncated history instead of guessing the next version', async () => {
    vi.mocked(listAllEntities).mockResolvedValue({
      data: [],
      meta: { total: 2, page: 1, per_page: 1, has_more: true },
    })
    await expect(records('reviews', { 'filter[owner]': 'R-3' })).rejects.toThrow()
  })
  it('uses field preconditions for selection edits', async () => {
    vi.mocked(getEntity).mockResolvedValue(selection)
    await flow.saveSelection(selection, 1, proposal)
    expect(updateEntity).toHaveBeenCalledWith(
      'record_publication',
      'PUB-R-3@selection',
      expect.objectContaining({ preconditions: { properties: { number: 'n', payload: 'p' } } })
    )
  })
  it('refuses a stale confirmation and never directly writes the published face', async () => {
    vi.mocked(getEntity).mockResolvedValue({
      ...selection,
      properties: { ...selection.properties, number: 2 },
    })
    await expect(flow.publish('publish', selection)).rejects.toThrow()
    expect(invokeCopy).not.toHaveBeenCalled()
    vi.mocked(getEntity).mockResolvedValue(selection)
    await flow.publish('publish', selection)
    await flow.publish('withdraw', selection)
    expect(invokeCopy).toHaveBeenNthCalledWith(1, 'record_publish', 'PUB-R-3')
    expect(invokeCopy).toHaveBeenNthCalledWith(2, 'record_withdraw', 'PUB-R-3')
    expect(updateEntity).not.toHaveBeenCalled()
  })
})

import { describe, it, expect, vi, beforeEach } from 'vitest'
import {
  createRelation,
  deleteRelation,
  getAllEntityRelations,
  getEntityRelations,
  moveRelation,
  registerEntityPlurals,
  updateRelationProperties,
} from './entities'
import { api } from './client'

vi.mock('./client', () => ({
  api: {
    get: vi.fn().mockResolvedValue([]),
    post: vi.fn().mockResolvedValue(undefined),
    patch: vi.fn().mockResolvedValue(undefined),
    delete: vi.fn().mockResolvedValue(undefined),
  },
}))

const CALLS: [string, 'get' | 'post' | 'patch' | 'delete', (v: string) => Promise<unknown>][] = [
  ['getAllEntityRelations id', 'get', (v) => getAllEntityRelations('ticket', v)],
  ['getEntityRelations id', 'get', (v) => getEntityRelations('ticket', v, 'owns', 'incoming')],
  ['getEntityRelations relation', 'get', (v) => getEntityRelations('ticket', 'T-1', v)],
  ['createRelation id', 'post', (v) => createRelation('ticket', v, 'owns', 'P-1')],
  ['createRelation relation', 'post', (v) => createRelation('ticket', 'T-1', v, 'P-1')],
  [
    'updateRelationProperties id',
    'patch',
    (v) => updateRelationProperties('ticket', v, 'owns', 'P-1', {}),
  ],
  [
    'updateRelationProperties target',
    'patch',
    (v) => updateRelationProperties('ticket', 'T-1', 'owns', v, {}),
  ],
  ['moveRelation target', 'patch', (v) => moveRelation('ticket', 'T-1', 'owns', v, {} as never)],
  ['deleteRelation relation', 'delete', (v) => deleteRelation('ticket', 'T-1', v, 'P-1')],
  ['deleteRelation target', 'delete', (v) => deleteRelation('ticket', 'T-1', 'owns', v)],
]

describe('relation paths', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    registerEntityPlurals(new Map([['ticket', 'tickets']]))
  })

  it.each(CALLS)('%s stays one path segment', async (_name, method, call) => {
    await call('SAFE')
    await call('../../_admin/x?a=1#b')
    const [safe, hostile] = vi.mocked(api[method]).mock.calls.map((c) => c[0] as string)
    expect(hostile).toBe(safe.replace('SAFE', '..%2F..%2F_admin%2Fx%3Fa%3D1%23b'))
  })

  it.each(CALLS)('%s encodes an escaped dot segment', async (_name, method, call) => {
    await call('%2e%2e')
    expect(vi.mocked(api[method]).mock.calls[0][0]).toContain('/%252e%252e')
  })

  it.each(CALLS)('%s refuses a dot segment', async (_name, method, call) => {
    await expect(call('..')).rejects.toThrow('invalid path segment')
    await expect(call('.')).rejects.toThrow('invalid path segment')
    expect(api[method]).not.toHaveBeenCalled()
  })

  it('leaves an ordinary address as it was', async () => {
    await deleteRelation('ticket', 'T-1@draft', 'has_part', 'P-2', 'incoming')
    expect(api.delete).toHaveBeenCalledWith(
      '/tickets/T-1@draft/relations/has_part/P-2?direction=incoming'
    )
  })
})

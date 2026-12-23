import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { createApp, effectScope } from 'vue'
import { createPinia } from 'pinia'
import { PiniaColada, useQuery, useQueryCache, type QueryCache } from '@pinia/colada'
import {
  REFETCH_JITTER_MAX_MS,
  cancelWhenVisible,
  installVisibleRefetch,
  invalidateWhenVisible,
  resetVisibleRefetch,
  runWhenVisible,
} from './visibleRefetch'

// TASK-550RD: a hidden tab must not refetch, and a tab that becomes visible
// refetches after a random delay so tabs waking together spread out.

let visibility: DocumentVisibilityState = 'visible'

function setVisibility(v: DocumentVisibilityState) {
  visibility = v
  document.dispatchEvent(new Event('visibilitychange'))
}

interface FakeEntry {
  active: boolean
  options: { enabled: boolean | (() => boolean) } | null
}

function fakeCache(entries: FakeEntry[]) {
  const refresh = vi.fn().mockResolvedValue(undefined)
  const invalidateQueries = vi.fn().mockResolvedValue(undefined)
  const cache = {
    getEntries: () => entries,
    refresh,
    invalidateQueries,
  } as unknown as QueryCache
  return { cache, refresh, invalidateQueries }
}

describe('visibleRefetch', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    visibility = 'visible'
    vi.spyOn(document, 'visibilityState', 'get').mockImplementation(() => visibility)
  })

  afterEach(() => {
    resetVisibleRefetch()
    vi.restoreAllMocks()
    vi.useRealTimers()
  })

  it('refetches active queries now when visible, marks them stale when hidden', () => {
    const { cache, invalidateQueries } = fakeCache([])
    void invalidateWhenVisible(cache, { key: ['entities'] })
    expect(invalidateQueries).toHaveBeenLastCalledWith({ key: ['entities'] }, true)

    visibility = 'hidden'
    void invalidateWhenVisible(cache, { key: ['entities'] })
    expect(invalidateQueries).toHaveBeenLastCalledWith({ key: ['entities'] }, false)
  })

  function mountQuery() {
    const app = createApp({ render: () => null })
    app.use(createPinia())
    app.use(PiniaColada, {})
    const signals: AbortSignal[] = []
    const settle: { ok: (value: string) => void; fail: (e: Error) => void }[] = []
    const scope = effectScope()
    const { cache, query } = app.runWithContext(() =>
      scope.run(() => ({
        cache: useQueryCache(),
        query: useQuery({
          key: ['entities', 'task'],
          query: ({ signal }) => {
            signals.push(signal)
            return new Promise<string>((ok, fail) => settle.push({ ok, fail }))
          },
        }),
      }))!
    )
    app.mount(document.createElement('div'))
    const events = async () => {
      for (let i = 0; i < 5; i++) void invalidateWhenVisible(cache, { key: ['entities'] })
      await vi.advanceTimersByTimeAsync(0)
    }
    const stop = () => {
      scope.stop()
      app.unmount()
    }
    return { query, signals, settle, events, stop }
  }

  it('lets a first load finish during a run of events, then refetches once', async () => {
    const { query, signals, settle, events, stop } = mountQuery()
    void query.refresh()
    await vi.advanceTimersByTimeAsync(0)
    const started = signals.length

    await events()
    expect(signals).toHaveLength(started)
    expect(signals[started - 1].aborted).toBe(false)

    settle[started - 1].ok('first')
    await vi.advanceTimersByTimeAsync(0)
    expect(query.data.value).toBe('first')
    expect(signals).toHaveLength(started + 1)

    settle[started].ok('second')
    await vi.advanceTimersByTimeAsync(0)
    expect(query.data.value).toBe('second')
    expect(signals).toHaveLength(started + 1)
    stop()
  })

  it('lets a first load finish in a hidden tab, and marks it stale after that', async () => {
    const { query, signals, settle, events, stop } = mountQuery()
    void query.refresh()
    await vi.advanceTimersByTimeAsync(0)
    const started = signals.length
    visibility = 'hidden'

    await events()
    expect(signals[started - 1].aborted).toBe(false)
    settle[started - 1].ok('first')
    await vi.advanceTimersByTimeAsync(0)
    expect(query.data.value).toBe('first')
    expect(signals).toHaveLength(started)

    void query.refresh()
    await vi.advanceTimersByTimeAsync(0)
    expect(signals).toHaveLength(started + 1)
    stop()
  })

  it('lets the retry of a failed first load finish', async () => {
    const { query, signals, settle, events, stop } = mountQuery()
    void query.refresh().catch(() => {})
    await vi.advanceTimersByTimeAsync(0)
    settle[signals.length - 1].fail(new Error('503'))
    await vi.advanceTimersByTimeAsync(0)
    expect(query.status.value).toBe('error')

    void query.refetch().catch(() => {})
    await vi.advanceTimersByTimeAsync(0)
    const retry = signals.length
    await events()
    expect(signals).toHaveLength(retry)
    expect(signals[retry - 1].aborted).toBe(false)
    settle[retry - 1].ok('first')
    await vi.advanceTimersByTimeAsync(0)
    expect(query.data.value).toBe('first')
    stop()
  })

  it('refreshes active, enabled queries after a jittered delay once visible', () => {
    const active = { active: true, options: { enabled: true } }
    const inactive = { active: false, options: { enabled: true } }
    const disabled = { active: true, options: { enabled: () => false } }
    const { cache, refresh } = fakeCache([active, inactive, disabled])
    vi.spyOn(Math, 'random').mockReturnValue(0.5)
    installVisibleRefetch(cache)

    setVisibility('hidden')
    vi.advanceTimersByTime(REFETCH_JITTER_MAX_MS)
    expect(refresh).not.toHaveBeenCalled()

    setVisibility('visible')
    vi.advanceTimersByTime(REFETCH_JITTER_MAX_MS / 2 - 1)
    expect(refresh).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1)
    expect(refresh).toHaveBeenCalledTimes(1)
    expect(refresh).toHaveBeenCalledWith(active)
  })

  it('does not refetch on reconnect while hidden', () => {
    const { cache, refresh } = fakeCache([{ active: true, options: { enabled: true } }])
    installVisibleRefetch(cache)
    visibility = 'hidden'
    window.dispatchEvent(new Event('online'))
    vi.advanceTimersByTime(REFETCH_JITTER_MAX_MS)
    expect(refresh).not.toHaveBeenCalled()

    visibility = 'visible'
    window.dispatchEvent(new Event('online'))
    vi.advanceTimersByTime(REFETCH_JITTER_MAX_MS)
    expect(refresh).toHaveBeenCalledTimes(1)
  })

  it('defers keyed work while hidden and runs the latest once when shown', () => {
    const { cache } = fakeCache([])
    installVisibleRefetch(cache)
    const first = vi.fn()
    const second = vi.fn()

    visibility = 'hidden'
    runWhenVisible('k', first)
    runWhenVisible('k', second)
    expect(first).not.toHaveBeenCalled()

    setVisibility('visible')
    vi.advanceTimersByTime(REFETCH_JITTER_MAX_MS)
    expect(first).not.toHaveBeenCalled()
    expect(second).toHaveBeenCalledTimes(1)

    const now = vi.fn()
    runWhenVisible('k', now)
    expect(now).toHaveBeenCalledTimes(1)
  })

  it('drops work cancelled before the tab is shown', () => {
    const { cache } = fakeCache([])
    installVisibleRefetch(cache)
    const kept = vi.fn()
    const dropped = vi.fn()
    setVisibility('hidden')
    runWhenVisible('kept', kept)
    runWhenVisible('dropped', dropped)
    cancelWhenVisible('dropped')

    setVisibility('visible')
    vi.advanceTimersByTime(REFETCH_JITTER_MAX_MS)
    expect(kept).toHaveBeenCalledTimes(1)
    expect(dropped).not.toHaveBeenCalled()
  })
})

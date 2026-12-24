import { watch } from 'vue'

/** Waits until `idle` holds, at most `ms`. Resolves false when time ran out. */
export function settlesWithin(idle: () => boolean, ms: number): Promise<boolean> {
  if (idle()) return Promise.resolve(true)
  return new Promise((resolve) => {
    const timer = setTimeout(() => finish(false), ms)
    const stop = watch(idle, (done) => done && finish(true))
    function finish(settled: boolean) {
      clearTimeout(timer)
      stop()
      resolve(settled)
    }
  })
}

/**
 * Things that follow each other (the steps of the morning, the truths). Each triggers itself as
 * it scrolls into view; the ones that arrive together — or while an earlier one is still under
 * way — are started in page order, each waiting for the gap its predecessor asks for.
 *
 * But nothing that is already on screen waits long: no delay is ever more than `maxWait`. When
 * the queue backs up (several arrive at once, or the reader scrolls faster than they play) the
 * gaps are squeezed evenly, so they still go in order, just closer together.
 *
 * `follow(order, start)`: `order` is the item's position on the page; `start(delay)` must set it
 * going `delay` ms from now and return the gap (ms) before the next one may begin.
 * No anime.js and no DOM in here (unit-tested in tests/motion.test.ts).
 */
export type Follow = (order: number, start: (delay: number) => number) => void

export function createSequencer(
  /** Longest an item may wait once it is on screen. */
  maxWait: number,
  /** Runs the batch; the motion layer passes `scan.guard` so an error undoes everything. */
  run: (fn: () => void) => void = fn => fn(),
  now: () => number = () => performance.now(),
): Follow {
  /** Time at which the next one may begin. */
  let free = 0
  let batch: { order: number; start: (delay: number) => number }[] = []
  return (order, start) => {
    // Several may enter in one scroll tick, in either direction: collect them, then go by order.
    if (!batch.length) {
      queueMicrotask(() => run(() => {
        const entered = batch.sort((a, b) => a.order - b.order)
        batch = []
        const t = now()
        // The first waits for whatever came before it (capped); the rest are spread over what is
        // left of maxWait if their natural gaps would take longer than that.
        const first = Math.min(Math.max(0, free - t), maxWait)
        const room = entered.length > 1 ? (maxWait - first) / (entered.length - 1) : 0
        let delay = first
        entered.forEach((one, i) => {
          const gap = one.start(delay)
          free = t + delay + gap
          if (i < entered.length - 1) delay += Math.min(gap, room)
        })
      }))
    }
    batch.push({ order, start })
  }
}

/**
 * Where the pen is. The line is written near the lower edge of the screen, and the pen keeps up: however
 * fast the page goes by, it is only a little above the place where it rests.
 *
 * `plan` decides, once per layout, when each bit of the line may be written and when it has to be there;
 * `follow` moves the pen, frame by frame. Places are px down the page, for the point of the screen where the
 * pen rests. Pure; unit-tested. Spec: DESIGN.md §4.
 */

/** The pen rests this far down the screen … */
export const EYE = 0.93
/** … and scrolling leaves it behind by no more than this much of the screen. */
const SLACK = 0.03
/** What `plan` needs to know of the line, bit by bit: how far down it is, whether it belongs to a shape (1), how many pens write there. */
export interface Bits { length: number; y: ArrayLike<number>; firm: ArrayLike<number>; pens: ArrayLike<number> }

export interface Plan {
  /** From here on the pen may write this bit … */
  due: Float32Array
  /** … and here it must be there. */
  must: Float32Array
  /** The highest place of this bit and all that follow: once that is below the screen, they can be taken back unseen. */
  rest: Float32Array
  /** The most bits the hand writes in a millisecond (0 = no limit: only a shape is written with care). */
  pace: Float32Array
  /** The line ends in the logo. */
  ends: boolean
}

/** How many bits have their place at or above `y`. Pure. */
export function headFor(places: Float32Array, y: number): number {
  let lo = 0, hi = places.length
  while (lo < hi) { const mid = (lo + hi) >> 1; if (places[mid]! <= y) lo = mid + 1; else hi = mid }
  return lo
}

/**
 * The line must arrive a little before the page ends, or a tall window would show the end of it only at the
 * very last pixel: squeeze whatever lies beyond `end` into the stretch after `knee`. Pure.
 */
export function squeeze(places: Float32Array, knee: number, end: number): void {
  const last = places[places.length - 1]!
  if (last <= end) return
  const from = Math.min(knee, end)
  for (let i = places.length - 1; i >= 0 && places[i]! > from; i--) places[i] = from + ((places[i]! - from) * (end - from)) / (last - from)
}

/**
 * @param step px of line per bit (half of it where the pen writes a shape)
 * @param width of the page: the wider, the faster the pen has to run across it
 * @param end the lowest place the pen can get to, at the very end of the page
 * @param logo the place where enough of the logo can be seen for the line to run into it
 */
export function plan({ length: n, y, firm, pens }: Bits, step: number, width: number, vh: number, end: number, logo?: number): Plan {
  const slack = vh * SLACK
  const due = new Float32Array(n), must = new Float32Array(n), rest = new Float32Array(n), pace = new Float32Array(n)
  // What turns back up is due together with the lowest point before it.
  let low = -Infinity
  for (let i = 0; i < n; i++) due[i] = low = Math.max(low, y[i]!)
  low = Infinity
  for (let i = n - 1; i >= 0; i--) rest[i] = low = Math.min(low, y[i]!)
  // The last stretch slows down until there is a logo to run into.
  if (logo !== undefined) {
    const wait = Math.max(0, logo - due[n - 1]!)
    for (let i = Math.max(0, n - 260); i < n; i++) due[i]! += wait * (1 - (n - i) / 260)
  }
  squeeze(due, end - vh * 0.35, end)

  /** How far the page moves, at least, while the pen writes bit i: at most 5 px of line for 1 px of page, more on a wide page. */
  const run = step / Math.max(5, width / 250)
  const move = (i: number) => (firm[i]! < 1 ? run : run / 2)

  /**
   * Bits [from, to) of the plain line. Straight across the page every one of them would be due at once: the pen takes
   * its time instead, sets off early, while most of the way is still below the screen, and is there a little late.
   * But where a shape begins, at `start`, it is on time.
   */
  let last = -Infinity, owed = -Infinity
  const plain = (from: number, to: number, start: number) => {
    const late = due.slice(from, to)
    for (let i = from + 1; i < to; i++) late[i - from] = Math.max(late[i - from]!, late[i - from - 1]! + move(i))
    for (let i = to - 2; i >= from; i--) due[i] = Math.min(due[i]!, due[i + 1]! - move(i))
    for (let i = to - 1; i >= from; i--) due[i] = Math.min(end, due[i]! * 0.65 + late[i - from]! * 0.35, (start -= move(i)))
    for (let i = from; i < to; i++) {
      due[i] = last = Math.max(last, due[i]!)
      must[i] = owed = Math.max(due[i]! + slack, owed + move(i))
    }
  }

  let at = 0
  for (let from = 0; from < n; from++) {
    if (firm[from]! < 1) continue
    let to = from, two = false, top = Infinity, bottom = -Infinity
    for (; to < n && firm[to] === 1; to++) { two ||= pens[to]! > 1; top = Math.min(top, y[to]!); bottom = Math.max(bottom, y[to]!) }
    // Two pens wait for nothing: they come down with the reader. A shape written by one is written in one go, as soon as
    // enough of it can be seen, and is finished before it has gone far up the screen.
    if (!two) {
      const start = Math.min(end, Math.max(top + Math.min((bottom - top) * 0.45, vh * 0.16), y[from]! - vh * 0.04))
      plain(at, from, start)
      last = Math.max(last, start)
      const done = Math.max(bottom + slack, last + (to - from) * move(from))
      for (let i = from; i < to; i++) {
        due[i] = last
        must[i] = owed = Math.max(owed, last + ((done - last) * (i - from)) / (to - from))
        pace[i] = 0.75
      }
      owed = Math.max(owed, done)
      at = to
    }
    from = to
  }
  plain(at, n, Infinity)
  return { due, must, rest, pace, ends: logo !== undefined }
}

/**
 * The next place of the pen, in bits. `top` is the top of the screen, `dy` how far the page has moved since
 * the last frame, `reach` how far the ink lies to either side of the line.
 */
export function follow(p: Plan, head: number, top: number, vh: number, dy: number, dt: number, reach = 0): number {
  const n = p.due.length, eye = top + vh * EYE
  dt = Math.max(0, dt) // (the first frame after a pause may carry a time a little in the past)
  if (dy > 0) {
    // The pen goes with the page. What it owed before (the first stroke, still on its way out of the logo) it makes up for
    // within a tenth of a second or a quarter of a screen; after a jump the ink is simply there.
    const debt = Math.max(0, headFor(p.must, eye - dy) - head)
    head = Math.max(head, headFor(p.must, eye) - debt * Math.exp(-dt / 90 - (dy * 4) / vh))
  }
  const may = headFor(p.due, eye), gap = may - head
  // Going back up, the ink on the screen stays; it is taken back once it has left at the bottom, a good piece at a time.
  if (gap <= 0) {
    const left = Math.max(may, headFor(p.rest, top + vh + reach))
    return head - left > 64 ? left : head
  }
  if (gap < 1) return may
  // The rest it does by itself: quick when far behind, unhurried when close.
  let step = gap * (1 - Math.exp(-dt / 210))
  const care = p.pace[Math.min(n - 1, Math.round(head))]!
  if (care) step = Math.max(dt * care * 0.55, Math.min(step, dt * care))
  // The last stretch keeps the pace of a pen, straight into the logo.
  if (p.ends && n - head < 420) step = Math.max(step, dt * 0.36)
  return head + Math.min(gap, step)
}

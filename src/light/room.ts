/**
 * Room beside the words. On a phone the margin is hardly wider than the line, and beside a full line of text there is
 * nothing else. But few lines of text are full: here the line learns how far the words reach, at every height, and leans
 * into the room they leave. A file of its own, which only narrow screens load. Spec: DESIGN.md §4, "On a phone".
 */
import type { Path, Pt } from './line'

/** Something the line keeps clear of: how far to the right it reaches, and from where to where down the page, px. */
export interface Box { right: number; top: number; bottom: number }
export interface Room {
  /** Another number whenever there is more room or less. */
  key: number
  /** Between two waypoints at the right edge the line leaves the edge for the room beside the words. */
  lean(path: Path, pts: Pt[], at: number[]): void
}

/** One number for so many px down the page. */
const ROW = 8
/** So far off (px) the line sees a line of words coming, and so long it takes to come back: long bows, no corners. */
const SIGHT = 104
/** Three soft passes of this many rows to either side: together they reach not quite as far as SIGHT. */
const SOFT = Math.floor(SIGHT / 3 / ROW)
/** px of the line, from the edge into the room and back. */
const EASE = 170

/** The room on this page, as it is laid out now. `clear`: so many px stay free beside the words, up to the middle of the line. */
export function roomBeside(host: HTMLElement, width: number, height: number, clear: number): Room {
  const most = width * 0.56, edge = roomFor(wordsOf(host, most - clear), most, height, clear)
  return { key: edge.reduce((n, v) => (n * 31 + Math.round(v)) % 1e9, 0), lean: (path, pts, at) => lean(path, pts, at, edge, width) }
}

/**
 * Words can change by themselves: when a service begins, "Next service: this morning at 9am" becomes "We are gathering right now.
 * Come and join us." The page may keep its size, but the room beside them is another. (Not all of #way: the line is in there, too.)
 */
export function watch(host: HTMLElement, changed: () => void): void {
  const words = new MutationObserver(changed)
  for (const part of host.querySelectorAll('main, footer')) words.observe(part, { subtree: true, childList: true, characterData: true })
}

/** Never seen, or seen elsewhere: words that travel with the screen ([data-keep="off"]) are not where they are now for long. */
const NOT = '.visually-hidden, script, style, noscript, [data-keep="off"]'
/** What has yet to rise into view stands lower than it will (reveal.ts, VisitMorning.vue, and what glides in when a page opens). */
const LOW = '[data-reveal="rise"].is-armed, .is-ahead, .enter-soft'

/**
 * Every line of words that reaches beyond `from`, and whatever else the line keeps clear of (buttons, links with their underline, icons,
 * photographs, [data-keep]): each where it stands once it is in view, to the pixel. The answer must be the same before and after:
 * a phone asks again whenever its address bar slides away, and the line would jump.
 */
export function wordsOf(host: HTMLElement, from: number): Box[] {
  const page = host.getBoundingClientRect(), boxes: Box[] = [], range = document.createRange()
  const add = (e: Element, rects: ArrayLike<DOMRect>) => {
    // (Asked in this order, a slow phone is done in a third of the time.)
    const long = Array.from(rects).filter(r => r.right - page.left > from && r.width > 1 && r.height > 1)
    if (!long.length || e.closest(NOT)) return
    const low = e.closest(LOW), top = page.top + (low ? Number(getComputedStyle(low).transform.split(/[,)]/)[5]) || 0 : 0) // matrix(1, 0, 0, 1, 0, 42)
    for (const r of long) boxes.push({ right: r.right - page.left, top: r.top - top, bottom: r.bottom - top })
  }
  const walk = document.createTreeWalker(host, NodeFilter.SHOW_TEXT)
  for (let node = walk.nextNode(); node; node = walk.nextNode()) {
    if (!node.nodeValue!.trim()) continue
    // The words of a <SplitText> rise and turn inside a frame that stands still.
    const e = node.parentElement!, still = e.parentElement!.matches('.w') && e.parentElement
    if (!still) range.selectNodeContents(node)
    add(e, still ? [still.getBoundingClientRect()] : range.getClientRects())
  }
  for (const e of host.querySelectorAll('svg, button, summary, .button, .link, [data-reveal="sweep"], [data-keep]')) add(e, [e.getBoundingClientRect()])
  return boxes
}

/** How far to the right the line has to stay, for every ROW of the page: a soft curve, never less than `clear` px beyond any words, and never left of `most`. Pure. */
export function roomFor(boxes: Box[], most: number, height: number, clear: number): Float64Array {
  const last = Math.ceil(height / ROW), edge = new Float64Array(last + 1).fill(most)
  for (const { right, top, bottom } of boxes) {
    for (let i = Math.max(0, Math.floor((top - SIGHT) / ROW)); i <= Math.min(last, Math.ceil((bottom + SIGHT) / ROW)); i++) edge[i] = Math.max(edge[i]!, right + clear)
  }
  for (let pass = 0; pass < 3; pass++) {
    // the mean of a window that slides down the page
    const was = edge.slice(), row = (i: number) => was[Math.min(last, Math.max(0, i))]!
    let sum = 0
    for (let i = -SOFT - 1; i < SOFT; i++) sum += row(i)
    for (let i = 0; i <= last; i++) edge[i] = (sum += row(i + SOFT) - row(i - SOFT - 1)) / (2 * SOFT + 1)
  }
  return edge
}

/** `at`: the sample of the path that stands at each of its points; `edge`: from roomFor; `width`: of the page. */
export function lean({ x, y, s, length }: Path, pts: Pt[], at: number[], edge: Float64Array, width: number): void {
  const soft = (t: number) => (t < 1 ? t * t * (3 - 2 * t) : 1)
  const beside = (p?: Pt) => p && p.x > width * 0.94 && p.x < width
  for (let k = 0; k < pts.length; k++) {
    const from = at[k]!
    while (beside(pts[k]) && beside(pts[k + 1])) k++
    for (let i = from, to = at[k]!; i < to; i++) {
      const row = Math.min(edge.length - 1.001, Math.max(0, y[i]! / ROW)), r = Math.floor(row)
      const free = Math.max(0, x[i]! - edge[r]! - (edge[r + 1]! - edge[r]!) * (row - r))
      // Softly where the room begins, or there is a corner; and never quite as deep as it could, now more, now less: no hand follows an edge.
      x[i]! -= (free * free) / (free + 12) * (0.7 + 0.3 * Math.sin(s[i]! / 260 + 2)) * soft((s[i]! - s[from]!) / EASE) * soft((s[to]! - s[i]!) / EASE)
    }
  }
  for (let i = 1; i < length; i++) s[i] = s[i - 1]! + Math.hypot(x[i]! - x[i - 1]!, y[i]! - y[i - 1]!)
}

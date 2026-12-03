/**
 * Page-curl engine — a real, bending page turn.
 *
 * The visible part of the page is cloned and sliced into thin vertical strips.
 * Each strip is wrapped around a moving cylinder (the "fold"), so the paper
 * bends smoothly instead of rotating as one rigid rectangle. Every strip gets a
 * pre-computed Web Animations keyframe track (transform + shading only), so
 * the browser can run the whole turn on the compositor at 60 fps.
 *
 * Works in every modern browser (no View Transitions needed). Client-only.
 * Spec: docs/DESIGN.md §4.
 */

export type CurlDirection = 'forward' | 'back' | 'fade'

/* ------------------------------------------------------------------ */
/* Geometry (pure — unit tested)                                       */
/* ------------------------------------------------------------------ */

export interface StripPose {
  /** horizontal offset from the strip's flat position (px) */
  dx: number
  /** lift toward the reader (px) */
  z: number
  /** surface angle (radians, 0 = flat, π = turned over) */
  theta: number
}

/**
 * Pose of a strip whose flat centre is at `x`, when the fold line is at `fold`
 * and the paper wraps around a cylinder of radius `r`.
 *  - left of the fold: flat
 *  - on the cylinder:  bends up toward the reader
 *  - past half a turn: lies face-down, travelling back to the left
 */
export function curlPose(x: number, fold: number, r: number): StripPose {
  const d = x - fold
  if (d <= 0) return { dx: 0, z: 0, theta: 0 }
  const arc = Math.PI * r
  if (d < arc) {
    const theta = d / r
    return { dx: fold + r * Math.sin(theta) - x, z: r * (1 - Math.cos(theta)), theta }
  }
  return { dx: fold - (d - arc) - x, z: 2 * r, theta: Math.PI }
}

/**
 * Like flicking a page: it moves the instant you touch it, then slows as it
 * settles. (An ease-in curve felt laggy — the page barely moved for ~250 ms.)
 */
export function easeTurn(t: number): number {
  return 1 - Math.pow(1 - t, 2.4)
}

/* ------------------------------------------------------------------ */
/* DOM                                                                 */
/* ------------------------------------------------------------------ */

const KEYFRAMES = 40

interface Rect { left: number; top: number; width: number; height: number; sheetTop: number }

function visibleSheetRect(sheet: HTMLElement): Rect {
  const r = sheet.getBoundingClientRect()
  const vh = window.innerHeight
  const top = Math.max(0, r.top)
  const bottom = Math.min(vh, r.bottom)
  return { left: r.left, top, width: r.width, height: Math.max(0, bottom - top), sheetTop: r.top }
}

/**
 * Clone the sheet once, replacing everything outside the viewport with empty
 * spacers of the same size (keeps clones tiny), and stripping ids/focusability.
 */
function cloneVisible(sheet: HTMLElement): HTMLElement {
  const vh = window.innerHeight
  const clone = sheet.cloneNode(true) as HTMLElement
  const offscreen = (r: DOMRect) => r.bottom < -50 || r.top > vh + 50

  // Walk original + clone in parallel at block level and prune off-screen blocks.
  const prune = (orig: Element, copy: Element, depth: number) => {
    const oKids = Array.from(orig.children)
    const cKids = Array.from(copy.children)
    oKids.forEach((o, i) => {
      const c = cKids[i]
      if (!c) return
      const r = o.getBoundingClientRect()
      if (offscreen(r)) {
        const spacer = document.createElement('div')
        const cs = getComputedStyle(o)
        // A child's margin can collapse out through the block's top/bottom edge (e.g. the
        // chapter opening's last child). The empty spacer has no children, so read the
        // block's *effective* margins from the gaps to its neighbours: a gap wider than the
        // neighbour's own margin can only come from this block's (collapsed) margin.
        const px = (v: string) => parseFloat(v) || 0
        const prev = oKids[i - 1]
        const next = oKids[i + 1]
        let mt = px(cs.marginTop)
        let mb = px(cs.marginBottom)
        if (prev) {
          const gap = r.top - prev.getBoundingClientRect().bottom
          if (gap > px(getComputedStyle(prev).marginBottom) + 0.5) mt = Math.max(mt, gap)
        }
        if (next) {
          const gap = next.getBoundingClientRect().top - r.bottom
          if (gap > px(getComputedStyle(next).marginTop) + 0.5) mb = Math.max(mb, gap)
        }
        spacer.style.cssText = `height:${r.height}px;margin:${mt}px ${cs.marginRight} ${mb}px ${cs.marginLeft};`
        c.replaceWith(spacer)
      } else if (depth < 4 && r.height > vh && o.tagName !== 'TABLE') {
        // (Tables are pruned row by row below: a <div> spacer inside one would break it.)
        prune(o, c, depth + 1)
      }
    })
  }
  /*
   * Tables (e.g. the Calendar's month grid) are costly to lay out and every copy of the page
   * is laid out again (×7 per turn), so off-screen rows are pruned first, while the clone
   * still mirrors the original element for element. Rows wholly below the
   * screen are dropped (the turning page is clipped at the bottom of the screen, so nothing
   * there can show). Rows above it still position what follows: a row can't be swapped for a
   * <div> spacer without breaking the table, so it keeps its cells (column widths and borders
   * stay put), loses their contents, and is pinned to its measured height.
   */
  const cRows = clone.querySelectorAll('tr')
  sheet.querySelectorAll('tr').forEach((o, i) => {
    const c = cRows[i]!
    const r = o.getBoundingClientRect()
    if (r.top >= vh) {
      c.remove()
    } else if (r.bottom < -50) {
      c.style.height = `${r.height}px`
      for (const cell of Array.from(c.cells)) cell.replaceChildren()
    }
  })
  prune(sheet, clone, 0)
  clone.querySelectorAll('[id]').forEach(el => el.removeAttribute('id'))
  clone.querySelectorAll('a, button, [tabindex]').forEach(el => el.setAttribute('tabindex', '-1'))
  clone.querySelectorAll('img[loading="lazy"]').forEach(el => el.setAttribute('loading', 'eager'))
  clone.removeAttribute('data-chapter')
  clone.setAttribute('aria-hidden', 'true')
  clone.style.cssText = `position:absolute;left:0;margin:0;max-width:none;width:${sheet.offsetWidth}px;`
  return clone
}

function el(cls: string, parent?: HTMLElement): HTMLElement {
  const d = document.createElement('div')
  d.className = cls
  parent?.appendChild(d)
  return d
}

export interface PreparedTurn {
  /** Where the old page's top edge was on screen (px; negative when scrolled into the page). */
  sheetTop: number
  /** Start the motion; resolves when the page has settled. */
  play(): Promise<void>
  /** Jump to the end and remove everything (used when interrupted). */
  finish(): void
}

/**
 * Read a CSS time token in ms. Handles both `1300ms` and `1.3s` — the CSS
 * minifier rewrites ms to s in production builds.
 */
export function cssTimeMs(value: string, fallback: number): number {
  const m = /^\s*([\d.]+)\s*(ms|s)?\s*$/i.exec(value)
  if (!m) return fallback
  const n = parseFloat(m[1]!)
  return m[2]?.toLowerCase() === 's' ? n * 1000 : n
}

function durationMs(): number {
  return cssTimeMs(getComputedStyle(document.documentElement).getPropertyValue('--turn-duration'), 1300)
}

/** Slices around the rolling edge (half show the page, half the paper back). */
function cylinderSlices(): number {
  const nav = navigator as Navigator & { deviceMemory?: number }
  const lowPower = (nav.hardwareConcurrency ?? 8) <= 2 || (nav.deviceMemory ?? 8) <= 2
  return lowPower ? 8 : 12
}

const clamp01 = (v: number) => Math.min(1, Math.max(0, v))

/**
 * Build the turning page for `sheet` (as it looks right now) and its
 * keyframes. `reverse` plays the curl backwards (page swings back in).
 *
 * The page is modelled the way paper actually turns, and only the part that
 * bends is sliced:
 *  - FLAT part (left of the fold): ONE copy of the page, uncovered by a
 *    sliding mask (outer/inner counter-translation — compositor-only).
 *  - ROLL (the cylinder): a handful of thin 3-D slices. The half facing the
 *    reader shows the page (each slice's copy slides so the right part of the
 *    page rolls over); the half facing away is plain paper.
 *  - TURNED-OVER part: ONE plain paper sheet lying on top, growing leftwards.
 * ≈ 7 copies of the page and ~20 animated layers in total, so it stays smooth
 * on modest hardware. Shading is static per slice (no animated filters).
 */
function buildCurl(sheet: HTMLElement, rect: Rect, reverse: boolean) {
  const W = rect.width
  const H = rect.height
  const R = Math.min(130, Math.max(44, W * 0.12))
  const K = cylinderSlices()
  const sliceArc = (Math.PI * R) / K // page width covered by one slice
  const foldStart = W
  const foldEnd = -Math.PI * R - 4 // everything has rolled over and left past the spine

  const layer = el('curl')
  layer.style.cssText = `left:${rect.left}px;top:${rect.top}px;width:${W}px;height:${H}px;`
  const template = cloneVisible(sheet)
  template.style.top = `${rect.sheetTop - rect.top}px`

  const dim = el('curl__dim', layer)
  const cast = el('curl__cast', layer)

  // Flat part: outer mask moves left, inner copy moves right by the same amount.
  const flat = el('curl__flat', layer)
  const flatInner = el('curl__flat-inner', flat)
  flatInner.appendChild(template.cloneNode(true))

  // Turned-over part: plain paper, right edge pinned to the fold, scaled in width.
  const over = el('curl__over', layer)

  // Roll slices
  const slices: { node: HTMLElement; inner: HTMLElement | null; phi: number }[] = []
  for (let j = 0; j < K; j++) {
    const phi = (j + 0.5) * (Math.PI / K)
    const node = el('curl__slice', layer)
    node.style.width = `${Math.ceil(sliceArc) + 1}px`
    let inner: HTMLElement | null = null
    if (phi < Math.PI / 2) {
      inner = el('curl__slice-inner', node)
      inner.appendChild(template.cloneNode(true))
      // light from the upper left: darker as the paper turns away
      node.style.setProperty('--shade', (0.42 * Math.sin(phi)).toFixed(3))
    } else {
      node.classList.add('curl__slice--back')
      node.style.setProperty('--shade', (0.3 * Math.sin(phi)).toFixed(3))
    }
    slices.push({ node, inner, phi })
  }

  const tracks: { node: HTMLElement; frames: Keyframe[] }[] = [
    { node: flat, frames: [] }, { node: flatInner, frames: [] }, { node: over, frames: [] },
    { node: cast, frames: [] }, { node: dim, frames: [] },
    ...slices.flatMap(sl => [{ node: sl.node, frames: [] as Keyframe[] }, ...(sl.inner ? [{ node: sl.inner, frames: [] as Keyframe[] }] : [])]),
  ]
  const track = (n: HTMLElement) => tracks.find(t => t.node === n)!.frames

  for (let k = 0; k <= KEYFRAMES; k++) {
    const t = k / KEYFRAMES
    // Reverse keeps the same responsive feel: fast at the start, settling at the end.
    const e = reverse ? 1 - easeTurn(t) : easeTurn(t)
    const fold = foldStart + (foldEnd - foldStart) * e
    const visibleFlat = Math.max(0, Math.min(W, fold))

    track(flat).push({ transform: `translateX(${(visibleFlat - W).toFixed(2)}px)`, offset: t })
    track(flatInner).push({ transform: `translateX(${(W - visibleFlat).toFixed(2)}px)`, offset: t })

    // Paper that has rolled all the way over lies face-down left of the fold.
    const overLen = Math.max(0, Math.min(W, W - fold - Math.PI * R))
    track(over).push({
      transform: `translate3d(${(fold - W).toFixed(2)}px,0,${(2 * R).toFixed(1)}px) scaleX(${(overLen / W).toFixed(4)})`,
      offset: t,
    })

    for (const sl of slices) {
      const pageLeft = fold + R * sl.phi - sliceArc / 2 // page x shown at this slice's left edge
      const exists = clamp01((W - pageLeft) / sliceArc) * clamp01((pageLeft + sliceArc) / sliceArc)
      const x = fold + R * Math.sin(sl.phi)
      const z = R * (1 - Math.cos(sl.phi))
      track(sl.node).push({
        transform: `translate3d(${(x - sliceArc / 2).toFixed(2)}px,0,${z.toFixed(2)}px) rotateY(${(-sl.phi).toFixed(4)}rad)`,
        opacity: exists.toFixed(3),
        offset: t,
      })
      if (sl.inner) track(sl.inner).push({ transform: `translateX(${(-pageLeft).toFixed(2)}px)`, offset: t })
    }

    const curlEdge = Math.min(W, fold + R)
    const lift = Math.sin(Math.PI * e)
    track(cast).push({ transform: `translateX(${curlEdge.toFixed(1)}px)`, opacity: lift.toFixed(3), offset: t })
    track(dim).push({ opacity: (0.18 * lift).toFixed(3), offset: t })
  }
  return { layer, tracks }
}

/** Apply a keyframe's values as inline style (to paint the first pose instantly). */
function applyFrame(node: HTMLElement, frame: Keyframe) {
  for (const [k, v] of Object.entries(frame)) {
    if (k !== 'offset' && k !== 'easing' && k !== 'composite') node.style.setProperty(k, String(v))
  }
}

const nextFrame = () => new Promise<void>(resolve => requestAnimationFrame(() => resolve()))

function cleanup(nodes: (HTMLElement | null)[], anims: Animation[]) {
  anims.forEach(a => a.cancel())
  nodes.forEach(n => n?.remove())
  document.documentElement.classList.remove('is-turning')
}

/**
 * Phase 1 — call BEFORE the route changes: freezes the current page on screen.
 * Phase 2 — call `play()` AFTER the new page is rendered and scrolled to top.
 */
export function prepareTurn(direction: CurlDirection): PreparedTurn | null {
  performance.mark('curl:prepare')
  const sheet = document.querySelector<HTMLElement>('.sheet')
  if (!sheet) return null
  const rect = visibleSheetRect(sheet)
  if (rect.height < 10) return null
  document.documentElement.classList.add('is-turning')

  let anims: Animation[] = []
  const nodes: HTMLElement[] = []
  let done = false

  const finish = () => {
    if (done) return
    done = true
    cleanup(nodes, anims)
  }

  const animate = async (tracks: { node: HTMLElement; frames: Keyframe[] }[], duration: number, waitFrames = 1) => {
    // Start the clock once the overlay has been painted, so the first part of
    // the turn is never lost to a rasterisation hitch.
    for (let i = 0; i < waitFrames; i++) await nextFrame()
    if (done) return
    performance.mark('curl:start')
    anims = tracks.map(({ node, frames }) =>
      node.animate(frames, { duration, easing: 'linear', fill: 'both' }),
    )
    return Promise.all(anims.map(a => a.finished)).then(() => undefined, () => undefined)
  }

  if (direction === 'forward') {
    // The old page, sliced and flat, sits exactly over the real page.
    const { layer, tracks } = buildCurl(sheet, rect, false)
    document.body.appendChild(layer)
    nodes.push(layer)
    // Paint the starting pose immediately so nothing flickers.
    tracks.forEach(({ node, frames }) => applyFrame(node, frames[0]!))
    return {
      sheetTop: rect.sheetTop,
      finish,
      play: async () => {
        if (done) return
        await animate(tracks, durationMs())
        finish()
      },
    }
  }

  // 'back' and 'fade': freeze the old page as a single static image first.
  const still = el('curl curl--still')
  still.style.cssText = `left:${rect.left}px;top:${rect.top}px;width:${rect.width}px;height:${rect.height}px;`
  const snap = cloneVisible(sheet)
  snap.style.top = `${rect.sheetTop - rect.top}px`
  still.appendChild(snap)
  document.body.appendChild(still)
  nodes.push(still)

  return {
    sheetTop: rect.sheetTop,
    finish,
    play: async () => {
      if (done) return
      if (direction === 'fade') {
        await animate([{ node: still, frames: [{ opacity: 1 }, { opacity: 0 }] }], 220, 0)
        finish()
        return
      }
      // The previous page swings back in from the left, over the old one.
      const newSheet = document.querySelector<HTMLElement>('.sheet')
      if (!newSheet) { finish(); return }
      const { layer, tracks } = buildCurl(newSheet, visibleSheetRect(newSheet), true)
      // Paint the new page's slices flat, hidden *under* the frozen old page,
      // so the browser rasterises them before they start moving (otherwise
      // they'd be drawn on demand mid-turn as they swing into view).
      layer.style.zIndex = '44'
      document.body.appendChild(layer)
      nodes.push(layer)
      await nextFrame()
      if (done) return
      tracks.forEach(({ node, frames }) => applyFrame(node, frames[0]!))
      layer.style.zIndex = '46'
      await animate(tracks, durationMs(), 0) // already painted under the still
      finish()
    },
  }
}

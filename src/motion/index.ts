/**
 * The motion layer (lazy chunk — never imported statically; see ./install.ts).
 *
 * It scans the page once when it loads and again every time a page turn has settled — always in
 * a quiet moment (browser idle, reader not scrolling; ./quiet.ts), never in the task that
 * evaluates this chunk. A scan arms the effects in ./effects.ts, one element per quiet moment, on
 * elements that are still below the screen; before the next scan,
 * and just before a page is frozen for a turn, everything from the previous scan is undone
 * (animations, scroll observers, split text, mutation observers, inline styles), so the page is
 * exactly what Vue rendered whenever the curl engine clones it. Nothing happens during a turn.
 * The same undo runs before printing.
 */
import { isPageTurning, onPageLeave, onPageSettled } from '@/composables/usePageTurn'
import { motionEnabled } from './install'
import { effects, warmUps } from './effects'
import { whenQuiet } from './quiet'
import { Scan } from './scan'

let scan: Scan | null = null
let cancelScan: (() => void) | null = null
let started = false

function teardown(): void {
  cancelScan?.()
  cancelScan = null
  scan?.dispose()
  scan = null
}

/** Undo the previous page's scan now; look at the new page at the next quiet moment. */
function rescan(): void {
  teardown()
  cancelScan = whenQuiet(() => {
    cancelScan = null
    // Checked on every scan: the reader may switch Reduce Motion on while the site is open.
    // And nothing is ever armed (hidden) while the page is being printed.
    if (!motionEnabled() || window.matchMedia?.('print').matches) return
    // The real page is the first .sheet in the document (turn overlays are appended after it).
    const sheet = document.querySelector<HTMLElement>('.sheet')
    if (!sheet || isPageTurning()) return
    const next = (scan = new Scan())
    // First scan only: anime's first-use costs, one small job each, before anything is armed.
    for (const warmUp of warmUps.splice(0)) next.prepare(warmUp)
    // Only finds the targets and queues them; Scan arms them one by one, in quiet moments.
    for (const effect of effects) next.guard(() => effect(sheet, next))
  })
}

export function startMotion(): void {
  if (started) return
  started = true
  onPageLeave(teardown)
  onPageSettled(rescan)
  // Printing: paper must show everything, so whatever is still armed (hidden) below the screen
  // goes back to its rendered state, exactly as on page-leave. Safari fires no reliable
  // `beforeprint`, hence the media query too. The page stays as rendered until the next turn.
  window.addEventListener('beforeprint', teardown)
  window.matchMedia?.('print').addEventListener?.('change', (e) => { if (e.matches) teardown() })
  if (!isPageTurning()) rescan()
}

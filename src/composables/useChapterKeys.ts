import { onBeforeUnmount, onMounted, type Ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { neighbours } from '@/content/chapters'

const SWIPE_MIN = 60
/** A swipe is quick (ms). A finger that rests, or slips slowly, means nothing by it. */
const SWIPE_TIME = 700
/** An arrow this soon (ms) after another key was meant for its neighbour: ↓ ↓ ↓ →. */
const SLIP_TIME = 600

/**
 * Move between chapters with ← / → keys and horizontal swipes on the page.
 * Ignores form fields and controls that may use the arrows themselves, modified keys and mostly-vertical gestures.
 */
export function useChapterKeys(sheet: Ref<HTMLElement | null>) {
  const route = useRoute()
  const router = useRouter()

  function go(dir: 'prev' | 'next') {
    const target = neighbours(route.path)[dir]
    if (target) router.push(target.path)
  }

  // Zoomed in, or large text has made the page wider than the window: readers push it sideways, never hijack that.
  const zoomed = () => { const v = window.visualViewport; return !!v && (v.scale > 1.01 || document.documentElement.scrollWidth > v.width + 1) }

  let otherKey = -SLIP_TIME
  function onKey(e: KeyboardEvent) {
    const dir = e.key === 'ArrowRight' ? 'next' : e.key === 'ArrowLeft' ? 'prev' : null
    if (!dir) { otherKey = e.timeStamp; return }
    if (e.timeStamp - otherKey < SLIP_TIME || e.repeat || zoomed()) return
    if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return
    const el = e.target as HTMLElement | null
    if (el?.closest('input, textarea, select, button, summary, [contenteditable="true"], dialog[open]')) return
    const marked = window.getSelection()
    if (marked?.type === 'Range') return
    // Every click leaves a text cursor. Only while somebody reads with one (F7) do the arrows move it, and then they are taken.
    const node = marked?.focusNode, offset = marked?.focusOffset
    setTimeout(() => { if (marked?.focusNode === node && marked?.focusOffset === offset) go(dir) })
  }

  let startX = 0
  let startY = 0
  let startTime = 0
  let tracking = false
  function onTouchStart(e: TouchEvent) {
    // (over the month table a swipe would mean another month)
    if (e.touches.length !== 1 || zoomed() || (e.target as Element).closest('table')) { tracking = false; return }
    tracking = true
    startX = e.touches[0]!.clientX
    startY = e.touches[0]!.clientY
    startTime = e.timeStamp
  }
  function onTouchEnd(e: TouchEvent) {
    const t = e.changedTouches[0]
    const swiped = tracking && !zoomed() && e.timeStamp - startTime < SWIPE_TIME
    tracking = false
    if (!t || !swiped) return
    const dx = t.clientX - startX
    const dy = t.clientY - startY
    if (Math.abs(dx) < SWIPE_MIN || Math.abs(dx) < Math.abs(dy) * 1.8) return
    go(dx < 0 ? 'next' : 'prev')
  }

  function onTouchCancel() { tracking = false }

  onMounted(() => {
    window.addEventListener('keydown', onKey)
    sheet.value?.addEventListener('touchstart', onTouchStart, { passive: true })
    sheet.value?.addEventListener('touchend', onTouchEnd, { passive: true })
    sheet.value?.addEventListener('touchcancel', onTouchCancel, { passive: true })
  })
  onBeforeUnmount(() => {
    window.removeEventListener('keydown', onKey)
    sheet.value?.removeEventListener('touchstart', onTouchStart)
    sheet.value?.removeEventListener('touchend', onTouchEnd)
    sheet.value?.removeEventListener('touchcancel', onTouchCancel)
  })
}

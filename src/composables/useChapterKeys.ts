import { onBeforeUnmount, onMounted, type Ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { neighbours } from '@/content/chapters'

const SWIPE_MIN = 60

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

  // Pinch-zoomed readers pan sideways — never hijack that.
  const zoomed = () => (window.visualViewport?.scale ?? 1) > 1.01

  function onKey(e: KeyboardEvent) {
    if (e.repeat || zoomed()) return
    if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return
    const el = e.target as HTMLElement | null
    if (el?.closest('input, textarea, select, button, summary, [contenteditable="true"], dialog[open]')) return
    if (e.key === 'ArrowRight') go('next')
    else if (e.key === 'ArrowLeft') go('prev')
  }

  let startX = 0
  let startY = 0
  let tracking = false
  function onTouchStart(e: TouchEvent) {
    if (e.touches.length !== 1 || zoomed()) { tracking = false; return }
    tracking = true
    startX = e.touches[0]!.clientX
    startY = e.touches[0]!.clientY
  }
  function onTouchEnd(e: TouchEvent) {
    if (!tracking || zoomed()) { tracking = false; return }
    tracking = false
    const t = e.changedTouches[0]
    if (!t) return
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

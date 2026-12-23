import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { sundaysOff } from '@/content/sundaysOff'
import { ui } from '@/content/ui'
import { nextService, type NextService } from '@/lib/nextService'

const say = (date: Date, weekday?: 'long') => date.toLocaleDateString('en-US', { timeZone: 'UTC', weekday, month: 'long', day: 'numeric' })

/**
 * The next service by the reader's clock. The server does not know the day, so all of this is empty
 * until the page is mounted: the first client render must equal the server's.
 */
export function useNextService() {
  const next = ref<NextService | null>(null)
  const update = () => { next.value = nextService(new Date(), sundaysOff) }
  let timer = 0
  onMounted(() => { update(); timer = window.setInterval(update, 60_000) })
  onBeforeUnmount(() => window.clearInterval(timer))
  return {
    next,
    /** "Sunday, December 27" */
    day: computed(() => (next.value ? say(next.value.date, 'long') : '')),
    /** "No service this Sunday, December 27.", or nothing. */
    notice: computed(() => {
      const off = next.value?.off
      return off ? (off.today ? ui.service.offToday : ui.service.off).replace('{date}', say(off.date)) : ''
    }),
  }
}

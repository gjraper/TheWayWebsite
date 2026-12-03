import type { RouteRecordRaw } from 'vue-router'
import { chapters, type Chapter } from '@/content/chapters'
import HomePage from '@/pages/HomePage.vue'
import VisitPage from '@/pages/VisitPage.vue'
import AboutPage from '@/pages/AboutPage.vue'
import WatchPage from '@/pages/WatchPage.vue'
import SisterChurchesPage from '@/pages/SisterChurchesPage.vue'
import NotFoundPage from '@/pages/NotFoundPage.vue'

/**
 * Pages are statically imported: each is a few KB, so every page turn is instant with no
 * extra network request.
 *
 * Exception — the Calendar is lazy-loaded: its month grid, upcoming list and the calendar
 * engine would push the shared bundle past the 60 KB gzip budget (ARCHITECTURE §6). To keep its
 * page turn instant too, `prefetchLazyPages()` (called from main.ts once the browser is idle)
 * fetches the chunk ahead of time. vue-router resolves lazy components *before* `beforeResolve`,
 * so the page-curl pipeline (usePageTurn) is unaffected; vite-ssg pre-renders it like any page.
 *
 * To add a page: add a chapter in content/chapters.ts, a component in pages/, and map it here.
 */
const CalendarPage = () => import('@/pages/CalendarPage.vue')

export const components: Record<Chapter['id'], RouteRecordRaw['component']> = {
  home: HomePage,
  visit: VisitPage,
  about: AboutPage,
  calendar: CalendarPage,
  watch: WatchPage,
  'sister-churches': SisterChurchesPage,
}

/** Lazy page chunks to warm up after load (see the note above). */
const lazyPages = [CalendarPage]

/** Fetch every lazy page chunk in the background (client-only; errors are ignored — the route retries). */
export function prefetchLazyPages(): Promise<unknown> {
  return Promise.allSettled(lazyPages.map(load => load()))
}

export const routes: RouteRecordRaw[] = [
  ...chapters.map(c => ({ path: c.path, name: c.id, component: components[c.id]! })),
  { path: '/:pathMatch(.*)*', name: 'not-found', component: NotFoundPage },
]

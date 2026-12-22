import type { RouteLocationNormalized, RouteRecordRaw } from 'vue-router'
import { chapters, type Chapter } from '@/content/chapters'
import HomePage from '@/pages/HomePage.vue'
import NotFoundPage from '@/pages/NotFoundPage.vue'

/**
 * Home and the 404 come with the first load; the other pages are their own chunks, each with its
 * own words, so that load stays under 60 KB gzip however much is written (ARCHITECTURE §6). Every page turn is still instant:
 * `prefetchLazyPages()` (called from main.ts once the browser is idle) fetches them ahead of time.
 * vue-router resolves lazy components *before* `beforeResolve`, so the painted page turn
 * (usePageTurn) never waits under the paint, and vite-ssg pre-renders them like any page.
 *
 * To add a page: add a chapter in content/chapters.ts, a component in pages/, and map it here.
 */
const VisitPage = () => import('@/pages/VisitPage.vue')
const AboutPage = () => import('@/pages/AboutPage.vue')
const CalendarPage = () => import('@/pages/CalendarPage.vue')
const WatchPage = () => import('@/pages/WatchPage.vue')
const SisterChurchesPage = () => import('@/pages/SisterChurchesPage.vue')
/** The blog exists from its first post on. Written this way, nothing of it is built before. */
const BlogPage = __BLOG__ ? () => import('@/pages/BlogPage.vue') : undefined
const BlogPostPage = __BLOG__ ? () => import('@/pages/BlogPostPage.vue') : undefined

export const components: Record<Chapter['id'], RouteRecordRaw['component']> = {
  home: HomePage,
  visit: VisitPage,
  about: AboutPage,
  calendar: CalendarPage,
  watch: WatchPage,
  blog: BlogPage,
  'sister-churches': SisterChurchesPage,
}

/** Lazy page chunks to warm up after load (see the note above). */
const lazyPages = [VisitPage, AboutPage, CalendarPage, WatchPage, SisterChurchesPage, BlogPage, BlogPostPage]

/** Fetch every lazy page chunk in the background (client-only; errors are ignored — the route retries). */
export function prefetchLazyPages(): Promise<unknown> {
  return Promise.allSettled(lazyPages.map(load => load?.()))
}

export const routes: RouteRecordRaw[] = [
  ...chapters.map(c => ({ path: c.path, name: c.id, component: components[c.id]! })),
  ...(BlogPostPage ? [{
    path: '/blog/:slug', name: 'post', component: BlogPostPage,
    beforeEnter: (to: RouteLocationNormalized) => import('@/content/blog').then(m => m.openPost(to)),
  }] : []),
  { path: '/:pathMatch(.*)*', name: 'not-found', component: NotFoundPage },
]

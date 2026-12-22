/**
 * The table of contents. ORDER MATTERS: it is the reading order,
 * decides page-turn direction, prev/next links and the menu.
 *
 * Title, opening line and search description of a page come from its file in data/ (the `page`
 * group). vite.config.ts picks just those out (__PAGES__), so the rest of a page's words can stay in
 * that page's own chunk. Home's description is in data/home.json.
 */
import { fill } from './fill'
import { home } from './pages/home'

export interface Chapter {
  id: 'home' | 'visit' | 'about' | 'calendar' | 'watch' | 'sister-churches'
  path: string
  numeral: string
  title: string
  /** Short title for the running head at the top of the page. */
  runningTitle: string
  /** SEO meta description. */
  description: string
  epigraph?: string
}

type PageWords = { title: string; line?: string; description: string }
const pages = fill<Record<string, PageWords>>(__PAGES__)
const say = ({ title, line, description }: PageWords) => ({ title, runningTitle: title, description, epigraph: line })

export const chapters: Chapter[] = [
  { id: 'home' as const, path: '/', title: 'The Way', runningTitle: 'Welcome', description: home.description },
  { id: 'visit' as const, path: '/visit', ...say(pages.visit!) },
  { id: 'about' as const, path: '/about', ...say(pages.about!) },
  { id: 'calendar' as const, path: '/calendar', ...say(pages.calendar!) },
  { id: 'watch' as const, path: '/watch', ...say(pages.watch!) },
  { id: 'sister-churches' as const, path: '/sister-churches', ...say(pages['sister-churches']!) },
].map((c, i) => ({ ...c, numeral: ['I', 'II', 'III', 'IV', 'V', 'VI'][i]! }))

export function chapterIndex(path: string): number {
  const clean = path.replace(/\/+$/, '') || '/'
  return chapters.findIndex(c => c.path === clean)
}

export function neighbours(path: string): { prev?: Chapter; next?: Chapter } {
  const i = chapterIndex(path)
  if (i < 0) return { next: chapters[0] }
  return { prev: chapters[i - 1], next: chapters[i + 1] }
}

/**
 * The book's table of contents. ORDER MATTERS: it is the reading order,
 * decides page-turn direction, prev/next links and the Contents panel.
 */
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

export const chapters: Chapter[] = [
  {
    id: 'home',
    path: '/',
    numeral: 'I',
    title: 'The Way',
    runningTitle: 'Welcome',
    description:
      'Welcome to The Way Praise and Worship. Join us for worship services, community and spiritual growth in Austin, TX — Sundays at 9am, in person or online.',
  },
  {
    id: 'visit',
    path: '/visit',
    numeral: 'II',
    title: 'Plan Your Visit',
    runningTitle: 'Plan Your Visit',
    description:
      'Planning your first Sunday at The Way Praise and Worship in Austin, TX? Service times, directions and what to expect — Sundays at 9am.',
    epigraph: 'Come as you are. We have saved you a seat.',
  },
  {
    id: 'about',
    path: '/about',
    numeral: 'III',
    title: 'About Us',
    runningTitle: 'About Us',
    description:
      'Learn about The Way Praise and Worship, our beliefs, our story and our mission to create a community of faith in Austin, TX.',
    epigraph: 'Discover our journey and the heart behind our community.',
  },
  {
    id: 'calendar',
    path: '/calendar',
    numeral: 'IV',
    title: 'Calendar',
    runningTitle: 'Calendar',
    description:
      'Upcoming services and events at The Way Praise and Worship in Austin, TX. Add them to your calendar or subscribe to stay up to date.',
    epigraph: 'The days and seasons of our life together.',
  },
  {
    id: 'watch',
    path: '/watch',
    numeral: 'V',
    title: 'Watch & Listen',
    runningTitle: 'Watch & Listen',
    description:
      'Worship with The Way Praise and Worship online. Join us live on Facebook Sundays at 9am, or watch recent messages any time.',
    epigraph: 'Wherever you are this Sunday, you can worship with us.',
  },
  {
    id: 'sister-churches',
    path: '/sister-churches',
    numeral: 'VI',
    title: 'Sister Churches',
    runningTitle: 'Sister Churches',
    description: 'Learn about our sister churches and our extended community of faith across Austin.',
  },
]

export function chapterIndex(path: string): number {
  const clean = path.replace(/\/+$/, '') || '/'
  return chapters.findIndex(c => c.path === clean)
}

export function neighbours(path: string): { prev?: Chapter; next?: Chapter } {
  const i = chapterIndex(path)
  if (i < 0) return { next: chapters[0] }
  return { prev: chapters[i - 1], next: chapters[i + 1] }
}

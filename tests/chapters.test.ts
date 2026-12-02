import { describe, expect, it } from 'vitest'
import { chapterIndex, chapters, neighbours } from '@/content/chapters'
import { turnDirection } from '@/composables/usePageTurn'
import { routes } from '@/router/routes'
import { images } from '@/content/images'
import { home } from '@/content/pages/home'
import { about } from '@/content/pages/about'
import { sisterChurchesPage } from '@/content/pages/sisterChurchesPage'

describe('chapters (reading order)', () => {
  it('has unique ids, paths and numerals', () => {
    for (const key of ['id', 'path', 'numeral'] as const) {
      expect(new Set(chapters.map(c => c[key])).size).toBe(chapters.length)
    }
  })

  it('every chapter has a route, plus a catch-all 404', () => {
    for (const c of chapters) expect(routes.some(r => r.path === c.path)).toBe(true)
    expect(routes.at(-1)?.path).toBe('/:pathMatch(.*)*')
  })

  it('finds chapters with or without trailing slash', () => {
    expect(chapterIndex('/about')).toBe(1)
    expect(chapterIndex('/about/')).toBe(1)
    expect(chapterIndex('/nope')).toBe(-1)
  })

  it('links neighbours in order', () => {
    expect(neighbours('/').prev).toBeUndefined()
    expect(neighbours('/').next?.id).toBe('about')
    expect(neighbours('/sister-churches').next).toBeUndefined()
  })
})

describe('page-turn direction', () => {
  it('turns forward when reading on and back when returning', () => {
    expect(turnDirection('/', '/about')).toBe('forward')
    expect(turnDirection('/sister-churches', '/')).toBe('back')
    expect(turnDirection('/about', '/missing')).toBe('fade')
  })
})

describe('content ↔ images', () => {
  it('every plate refers to an optimised image', () => {
    for (const name of [home.plate.image, about.plate.image, sisterChurchesPage.plate.image]) {
      expect(images[name]?.widths.length).toBeGreaterThan(0)
    }
  })
})

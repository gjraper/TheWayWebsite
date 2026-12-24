import { describe, expect, it } from 'vitest'
import { chapterIndex, chapters, neighbours } from '@/content/chapters'
import { turnDirection } from '@/composables/usePageTurn'
import { components, routes } from '@/router/routes'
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

  it('reads in the agreed order with consecutive numerals', () => {
    expect(chapters.map(c => c.id)).toEqual(['home', 'visit', 'about', 'calendar', 'watch', 'sister-churches'])
    expect(chapters.map(c => c.numeral)).toEqual(['I', 'II', 'III', 'IV', 'V', 'VI'])
  })

  it('every chapter has a route with a page component, plus a catch-all 404', () => {
    for (const c of chapters) {
      expect(components[c.id]).toBeTruthy()
      const route = routes.find(r => r.path === c.path)
      expect(route?.name).toBe(c.id)
      expect(route?.component).toBe(components[c.id])
    }
    expect(routes).toHaveLength(chapters.length + 1)
    expect(routes.at(-1)?.path).toBe('/:pathMatch(.*)*')
  })

  it('finds chapters with or without trailing slash', () => {
    expect(chapterIndex('/visit')).toBe(1)
    expect(chapterIndex('/about')).toBe(2)
    expect(chapterIndex('/about/')).toBe(2)
    expect(chapterIndex('/nope')).toBe(-1)
  })

  it('links neighbours in order', () => {
    expect(neighbours('/').prev).toBeUndefined()
    expect(neighbours('/').next?.id).toBe('visit')
    expect(neighbours('/about').prev?.id).toBe('visit')
    expect(neighbours('/about').next?.id).toBe('calendar')
    expect(neighbours('/watch').next?.id).toBe('sister-churches')
    expect(neighbours('/sister-churches').next).toBeUndefined()
  })
})

describe('page-turn direction', () => {
  it('strokes travel forward when reading on and back when returning', () => {
    expect(turnDirection('/', '/visit')).toBe('forward')
    expect(turnDirection('/visit', '/about')).toBe('forward')
    expect(turnDirection('/watch', '/calendar')).toBe('back')
    expect(turnDirection('/sister-churches', '/')).toBe('back')
    expect(turnDirection('/about', '/missing')).toBe('fade')
  })
})

describe('content ↔ images', () => {
  it('every photograph refers to an optimised image', () => {
    for (const name of [home.plate.image, about.plate.image, sisterChurchesPage.plate.image]) {
      expect(images[name]?.widths.length).toBeGreaterThan(0)
    }
  })
})

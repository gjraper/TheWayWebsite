import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import SplitText from '@/components/SplitText.vue'
import ResponsiveImage from '@/components/ResponsiveImage.vue'
import ExternalLink from '@/components/ExternalLink.vue'
import { images } from '@/content/images'

describe('SplitText', () => {
  const text = 'He leads us to live life at the razor’s edge — striving for growth.'
  it('wraps every word but reads, copies and translates as the same sentence', () => {
    const w = mount(SplitText, { props: { text } })
    expect(w.element.textContent).toBe(text)
    expect(w.findAll('.w')).toHaveLength(text.split(' ').length)
    expect(w.findAll('.w > span').map(s => s.attributes('style'))[2]).toContain('--i: 2')
  })
  it('keeps the spaces between the words, not inside them', () => {
    const w = mount(SplitText, { props: { text: 'Plan Your Visit', as: 'p' } })
    expect(w.element.tagName).toBe('P')
    expect(Array.from<Node>(w.element.childNodes).filter(n => n.nodeType === 3 && n.textContent === ' ')).toHaveLength(2)
    expect(w.findAll('.w').every(s => !/\s/.test(s.element.textContent!))).toBe(true)
  })
  it('copes with a single word', () => {
    expect(mount(SplitText, { props: { text: 'Calendar' } }).element.textContent).toBe('Calendar')
  })
})

describe('ResponsiveImage', () => {
  it('offers AVIF and WebP sources and lazy-loads by default', () => {
    const w = mount(ResponsiveImage, { props: { name: 'stage', alt: 'Stage' } })
    expect(w.findAll('source').map(s => s.attributes('type'))).toEqual(['image/avif', 'image/webp'])
    const img = w.find('img')
    expect(img.attributes('loading')).toBe('lazy')
    expect(img.attributes('width')).toBeTruthy()
    expect(img.attributes('alt')).toBe('Stage')
  })
  it('loads eagerly with high priority when above the fold', () => {
    const img = mount(ResponsiveImage, { props: { name: 'stage', alt: 'x', priority: true } }).find('img')
    expect(img.attributes('loading')).toBe('eager')
    expect(img.attributes('fetchpriority')).toBe('high')
  })
})

describe('ExternalLink', () => {
  it('opens safely in a new tab', () => {
    const a = mount(ExternalLink, { props: { href: 'https://example.org' }, slots: { default: 'Go' } }).find('a')
    expect(a.attributes('target')).toBe('_blank')
    expect(a.attributes('rel')).toContain('noopener')
  })
})

describe('ResponsiveImage formats & cache-busting', () => {
  it('uses content-hashed URLs and skips WebP when the pipeline dropped it', () => {
    const w = mount(ResponsiveImage, { props: { name: 'turf', alt: 'Turf' } })
    const types = w.findAll('source').map(s => s.attributes('type'))
    expect(types.includes('image/webp')).toBe(images.turf.formats.includes('webp'))
    expect(w.find('img').attributes('src')).toMatch(new RegExp(`turf-\\d+\\.${images.turf.hash}\\.jpg$`))
  })
})

import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import Verse from '@/components/Verse.vue'
import ResponsiveImage from '@/components/ResponsiveImage.vue'
import ExternalLink from '@/components/ExternalLink.vue'
import { images } from '@/content/images'

describe('Verse', () => {
  it('renders a verse number unless it has a drop cap', () => {
    expect(mount(Verse, { props: { n: 3 }, slots: { default: 'Text' } }).find('sup').text()).toBe('3')
    expect(mount(Verse, { props: { n: 1, dropCap: true }, slots: { default: 'Text' } }).find('sup').exists()).toBe(false)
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

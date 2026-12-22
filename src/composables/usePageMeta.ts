import { useHead } from '@unhead/vue'
import { site } from '@/content/site'
import { imageUrl, images } from '@/content/images'
import type { Chapter } from '@/content/chapters'
import { blogPage } from '@/content/pages/blog'
import { home } from '@/content/pages/home'

/** Production origin: VITE_SITE_URL (Vercel env) wins, else site.url. Empty = omit absolute URLs. */
export const SITE_URL = (import.meta.env.VITE_SITE_URL || site.url || '').replace(/\/+$/, '')

/** Social-share image: the largest JPEG of the photograph on Home. */
const shareImage = (() => {
  const name = home.plate.image
  const e = images[name]
  const w = e.widths[e.widths.length - 1]!
  return { path: imageUrl(name, w, 'jpg'), width: w, height: Math.round(w / e.aspect), alt: home.plate.alt }
})()

/** Title, description, canonical and social tags for a page. */
export function usePageMeta(chapter: Pick<Chapter, 'title' | 'description' | 'path'> & { noindex?: boolean }) {
  const title = chapter.path === '/' ? `${site.name} | A Community of Faith` : `${chapter.title} | ${site.name}`
  const url = SITE_URL ? `${SITE_URL}${chapter.path}` : undefined
  const image = SITE_URL ? `${SITE_URL}${shareImage.path}` : undefined

  useHead({
    title,
    htmlAttrs: { lang: 'en' },
    meta: [
      { name: 'description', content: chapter.description },
      { property: 'og:type', content: 'website' },
      { property: 'og:site_name', content: site.name },
      { property: 'og:title', content: title },
      { property: 'og:description', content: chapter.description },
      ...(url ? [{ property: 'og:url', content: url }] : []),
      ...(image
        ? [
            { property: 'og:image', content: image },
            { property: 'og:image:width', content: String(shareImage.width) },
            { property: 'og:image:height', content: String(shareImage.height) },
            { property: 'og:image:alt', content: shareImage.alt },
            { name: 'twitter:card', content: 'summary_large_image' },
          ]
        : [{ name: 'twitter:card', content: 'summary' }]),
      ...(chapter.noindex ? [{ name: 'robots', content: 'noindex' }] : []),
    ],
    link: [
      ...(url && !chapter.noindex ? [{ rel: 'canonical' as const, href: url }] : []),
      ...(__BLOG__ ? [{ rel: 'alternate' as const, type: 'application/atom+xml', title: `${site.name}: ${blogPage.title}`, href: '/blog/feed.xml' }] : []),
    ],
  })
}

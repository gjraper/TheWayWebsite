import { useHead } from '@unhead/vue'
import { site } from '@/content/site'
import { imageUrl, images, type ImageName } from '@/content/images'
import type { Chapter } from '@/content/chapters'
import { blogPage } from '@/content/pages/blog'
import { home } from '@/content/pages/home'

/** Production origin: VITE_SITE_URL (Vercel env) wins, else site.url. Empty = omit absolute URLs. */
export const SITE_URL = (import.meta.env.VITE_SITE_URL || site.url || '').replace(/\/+$/, '')

/** A photograph for shared links and search results: its largest JPEG. */
const sharePicture = ({ image, alt }: { image: ImageName; alt: string }) => {
  const e = images[image]
  const w = e.widths[e.widths.length - 1]!
  return { path: imageUrl(image, w, 'jpg'), width: w, height: Math.round(w / e.aspect), alt }
}
/** Pages without a photograph of their own show the one on Home. */
const homePicture = sharePicture(home.plate)

/** The same picture with its full address, for search engines. */
export const shareImageUrl = `${SITE_URL}${homePicture.path}`

/**
 * schema.org data for search engines (lib/searchData.ts). Only the finished page needs it, so call it inside
 * `if (import.meta.env.SSR)`: then nothing of it, and nothing that makes it, is in the scripts.
 */
export function useSearchData(key: string, data: object) {
  if (SITE_URL) useHead({ script: [{ type: 'application/ld+json', key, textContent: JSON.stringify(data).replace(/</g, '\\u003c') }] })
}

/** Title, description, canonical and social tags for a page. */
export function usePageMeta(chapter: Pick<Chapter, 'title' | 'searchTitle' | 'description' | 'path'> & { noindex?: boolean }, plate?: { image: ImageName; alt: string }) {
  const title = chapter.path === '/' ? `${site.name} | ${site.kind}` : `${chapter.searchTitle ?? chapter.title} | ${site.name}`
  const url = SITE_URL ? `${SITE_URL}${chapter.path}` : undefined
  const shareImage = plate ? sharePicture(plate) : homePicture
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
      // Search results may show our photograph large; without this word they choose a small one.
      { name: 'robots', content: chapter.noindex ? 'noindex' : 'max-image-preview:large' },
    ],
    link: [
      ...(url && !chapter.noindex ? [{ rel: 'canonical' as const, href: url }] : []),
      ...(__BLOG__ ? [{ rel: 'alternate' as const, type: 'application/atom+xml', title: `${site.name}: ${blogPage.title}`, href: '/blog/feed.xml' }] : []),
    ],
  })
}

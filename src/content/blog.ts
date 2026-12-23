/**
 * The blog's posts, newest first (written by vite/blogPlugin.ts from src/content/blog/*.json).
 * Only the lazy blog pages may import this file: it would weigh on every page otherwise.
 */
import type { RouteLocationNormalized, RouteLocationRaw } from 'vue-router'
import { posts, texts } from 'virtual:blog'

export { posts }

const loaded = new Map<string, string>()

/**
 * The widest word of a title, in letters of average width: a title is set no larger than lets that word
 * stand on one line. An m takes more room than an i, and a capital more than a small letter.
 */
export function widestWord(title: string): number {
  const room = (c: string) => (/[mw]/i.test(c) ? 1.6 : /[fijlrtI.,:;!'’]/.test(c) ? 0.65 : /\p{Lu}/u.test(c) ? 1.2 : 1)
  return Math.max(...title.split(/\s+/).map(w => Array.from(w).reduce((sum, c) => sum + room(c), 0)))
}

/** Fetch a post's text ahead of time, or once more on the way to it. */
export async function loadText(slug: string): Promise<void> {
  if (!loaded.has(slug) && Object.hasOwn(texts, slug)) loaded.set(slug, (await texts[slug]!()).default)
}
/** The text as HTML: made at build time by src/lib/postHtml.ts, which lets no HTML of its own through. */
export const textOf = (slug: string): string => loaded.get(slug) ?? ''

/** Route guard: the text is here before the page is shown, and an unknown address is "not found". */
export async function openPost(to: RouteLocationNormalized): Promise<RouteLocationRaw | void> {
  const slug = String(to.params.slug)
  if (!posts.some(p => p.slug === slug)) return { name: 'not-found', params: { pathMatch: to.path.slice(1).split('/') }, query: to.query, hash: to.hash }
  await loadText(slug)
}

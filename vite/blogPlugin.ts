/**
 * Vite plugin: the blog, from one file per post (src/content/blog/<address>.json).
 *
 *   virtual:blog            facts of every post, newest first, and a loader for each one's text
 *   virtual:blog/<address>/text  the text of one post, Markdown already made into HTML
 *   /blog/feed.xml          Atom feed (only when there is a post)
 *
 * Both modules are only ever imported by the lazy blog pages, so posts never weigh on the rest of
 * the site. In dev, adding or changing a post restarts the server (the routes depend on it).
 *
 * Relative imports only (no `@/` alias in the Vite config).
 */
import { createHash } from 'node:crypto'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { basename, join, resolve } from 'node:path'
import type { Plugin } from 'vite'
import { checkPost, isSlug, type Post } from '../src/content/schema'
import { chicagoDateTime } from '../src/lib/calendar'
import { NEW_TAB, postHtml } from '../src/lib/postHtml'

export type BlogPost = Post & { slug: string }

/**
 * Every post up to `today` (YYYY-MM-DD, in Austin), newest first. A later one waits for the first
 * build on or after its date. A file that breaks the rules stops the build and says why.
 */
export function readPosts(dir: string, today: string): BlogPost[] {
  if (!existsSync(dir)) return []
  return readdirSync(dir).filter(f => f.endsWith('.json')).map((file) => {
    const slug = basename(file, '.json')
    const post = JSON.parse(readFileSync(join(dir, file), 'utf8')) as Post
    const wrong = checkPost(post).map(p => `${p.at.join(' › ')}: ${p.message}`)
    if (slug === 'index') wrong.push('A post cannot be called “index”: that is the address of the blog itself. Please rename the file.')
    else if (!isSlug(slug)) wrong.push('The file name may only have a-z, 0-9 and single hyphens, at most 80 of them.')
    if (wrong.length) throw new Error(`Blog post ${file}\n  ${wrong.join('\n  ')}`)
    return { slug, ...post }
  }).filter(p => p.date <= today).sort((a, b) => (a.date === b.date ? (a.slug < b.slug ? -1 : 1) : a.date < b.date ? 1 : -1))
}

export interface BlogPluginOptions {
  posts: BlogPost[]
  /** Where the posts are (watched in dev). */
  dir: string
  /** Name of the feed. */
  title: string
  /** Production origin without a trailing slash, or ''. */
  origin: string
}

const xml = (s: string) => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!)
/** A feed reader knows an entry by its id, so it must survive a new domain: made from the address alone. */
const permanentId = (name: string) =>
  `urn:uuid:${createHash('sha1').update(`the-way/blog/${name}`).digest('hex').replace(/^(.{8})(.{4}).(.{3}).(.{3})(.{12}).*$/, '$1-$2-5$3-8$4-$5')}`

/** Atom 1.0, the newest twenty. Exported for the tests. */
export function atomFeed({ posts, title, origin }: Pick<BlogPluginOptions, 'posts' | 'title' | 'origin'>): string {
  const when = (p: BlogPost) => chicagoDateTime(p.date, '09:00')
  // Readers show the text away from the site: links get the full address, and our note for screen readers goes.
  const body = (p: BlogPost) => postHtml(p.body).replaceAll(NEW_TAB, '').replace(/href="\/(?!\/)/g, `href="${origin}/`)
  return [
    '<?xml version="1.0" encoding="utf-8"?>',
    '<feed xmlns="http://www.w3.org/2005/Atom" xml:lang="en">',
    `<title>${xml(title)}</title>`,
    `<id>${permanentId('')}</id>`,
    `<updated>${when(posts[0]!)}</updated>`,
    `<link rel="self" type="application/atom+xml" href="${origin}/blog/feed.xml"/>`,
    `<link rel="alternate" type="text/html" href="${origin}/blog"/>`,
    ...posts.slice(0, 20).flatMap(p => [
      '<entry>',
      `<title>${xml(p.title)}</title>`,
      `<id>${permanentId(p.slug)}</id>`,
      `<link rel="alternate" type="text/html" href="${origin}/blog/${p.slug}"/>`,
      `<published>${when(p)}</published>`,
      `<updated>${when(p)}</updated>`,
      `<author><name>${xml(p.author)}</name></author>`,
      `<summary>${xml(p.summary)}</summary>`,
      `<content type="html">${xml(body(p))}</content>`,
      '</entry>',
    ]),
    '</feed>', '',
  ].join('\n')
}

const ID = 'virtual:blog'
/** Ends in a fixed word: chunks are named after it, and a post may be called anything ("light", "app"). */
const textId = (slug: string) => `${ID}/${slug}/text`

export function blogPlugin(options: BlogPluginOptions): Plugin {
  const { posts } = options
  const dir = resolve(options.dir)
  let isSSR = false

  return {
    name: 'the-way:blog',

    configResolved(config) { isSSR = !!config.build.ssr },

    resolveId: id => (id === ID || id.startsWith(`${ID}/`) ? `\0${id}` : undefined),

    load(id) {
      if (id === `\0${ID}`) {
        const facts = posts.map(({ body: _body, ...p }) => p)
        const texts = posts.map(p => `${JSON.stringify(p.slug)}: () => import(${JSON.stringify(textId(p.slug))})`)
        return `export const posts = ${JSON.stringify(facts)}\nexport const texts = { ${texts.join(', ')} }`
      }
      const post = posts.find(p => id === `\0${textId(p.slug)}`)
      if (post) return `export default ${JSON.stringify(postHtml(post.body))}`
    },

    configureServer(server) {
      server.watcher.add(dir)
      server.watcher.on('all', (_event, file) => { if (file.startsWith(dir) && file.endsWith('.json')) void server.restart() })
      server.middlewares.use((req, res, next) => {
        const path = (req.url ?? '').split('?')[0]!
        if (posts.length && path === '/blog/feed.xml') {
          res.setHeader('Content-Type', 'application/atom+xml; charset=utf-8')
          return res.end(atomFeed(options))
        }
        const picture = pictures(dir).find(p => p.url === path)
        if (picture) return res.end(readFileSync(picture.file))
        next()
      })
    },

    generateBundle() {
      if (isSSR || !posts.length) return
      this.emitFile({ type: 'asset', fileName: 'blog/feed.xml', source: atomFeed(options) })
      for (const p of pictures(dir)) this.emitFile({ type: 'asset', fileName: p.url.slice(1), source: readFileSync(p.file) })
    },
  }
}

/**
 * Real posts keep their pictures in public/images/blog. Test posts (BLOG_DIR) bring their own in a
 * folder `images` beside them, so that they never lie in public/ where they would be published.
 */
function pictures(dir: string) {
  const from = join(dir, 'images')
  return existsSync(from) ? readdirSync(from).map(f => ({ url: `/images/blog/${f}`, file: join(from, f) })) : []
}

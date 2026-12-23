/**
 * A blog post's text (Markdown) → HTML. The site's build and the Desk's preview use this one
 * function, so what an editor sees is what visitors get. It is never part of the site's JavaScript.
 *
 * Allowed: paragraphs, two sizes of heading, bold, italic, links, lists, quotes, rules. Nothing else
 * is switched on, so HTML, pictures and code come out as the plain text that was typed.
 * RELATIVE imports only: vite/blogPlugin.ts reads this file.
 */
import MarkdownIt from 'markdown-it'
import { ui } from '../content/ui'

/** Said after links that leave the site, as in ExternalLink.vue. */
export const NEW_TAB = `<span class="visually-hidden"> ${ui.newTab}</span>`

/** https, mailto, or a path on this site ("//host" and "/\host" are other sites in disguise). */
export const isPostLink = (url: string): boolean => /^(?:https:\/\/[^\s/]|mailto:[^\s]|\/(?![/\\]|%5c))/i.test(url)

// `breaks`: one press of Enter is a new line, as it was typed. No smart quotes, no guessed links.
const md = new MarkdownIt('zero', { html: false, linkify: false, typographer: false, breaks: true })
  .enable(['heading', 'hr', 'list', 'blockquote', 'emphasis', 'link', 'newline', 'escape'])
md.validateLink = isPostLink

// The page's title is the h1: headings start at h2 and never skip a level.
md.core.ruler.push('headings', ({ tokens }) => {
  let last = 1
  for (const t of tokens) {
    if (t.type === 'heading_open') last = t.markup.length > 2 && last > 1 ? 3 : 2
    if (t.type.startsWith('heading_')) t.tag = `h${last}`
  }
})

const leaves = (href: unknown) => /^https:/i.test(String(href))
md.renderer.rules.link_open = (tokens, i, options, _env, self) => {
  const t = tokens[i]!
  if (leaves(t.attrGet('href'))) { t.attrSet('target', '_blank'); t.attrSet('rel', 'noopener noreferrer') }
  return self.renderToken(tokens, i, options)
}
md.renderer.rules.link_close = (tokens, i, options, _env, self) => {
  let open = i
  while (tokens[open]!.type !== 'link_open') open-- // a link never holds another link
  return (leaves(tokens[open]!.attrGet('href')) ? NEW_TAB : '') + self.renderToken(tokens, i, options)
}

export const postHtml = (markdown: string): string => md.render(markdown)

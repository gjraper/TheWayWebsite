// Pure helpers for scripts/check-dist.mjs (and tests/checkDist.test.ts): no file system here.
import { createHash } from 'node:crypto'

/** Script types that are data, never executed — so CSP script-src doesn't apply to them. */
const DATA_SCRIPT_TYPES = new Set(['application/ld+json', 'application/json'])

/** The value of one attribute in a raw tag's attribute string (null if absent). */
export function attr(attrs, name) {
  const m = new RegExp(`(?:^|\\s)${name}(?:\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s"'>]+)))?(?=\\s|/|$)`, 'i').exec(attrs)
  if (!m) return null
  return m[1] ?? m[2] ?? m[3] ?? ''
}

/**
 * Every inline, executable <script> body exactly as it appears in the HTML (what the browser
 * hashes for CSP): no `src`, and not a data type such as application/ld+json.
 */
export function inlineScripts(html) {
  const out = []
  for (const m of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi)) {
    const attrs = m[1]
    if (attr(attrs, 'src') !== null) continue
    const type = (attr(attrs, 'type') ?? '').trim().toLowerCase()
    if (DATA_SCRIPT_TYPES.has(type)) continue
    // The HTML parser normalises CRLF/CR to LF before the browser hashes the text.
    out.push(m[2].replace(/\r\n?/g, '\n'))
  }
  return out
}

/** CSP hash source for a script body, e.g. 'sha256-abc…=' (with the quotes). */
export function cspHash(body) {
  return `'sha256-${createHash('sha256').update(body, 'utf8').digest('base64')}'`
}

/** The Content-Security-Policy value of the catch-all `/(.*)` rule in vercel.json. */
export function cspFromVercel(vercel) {
  for (const rule of vercel.headers ?? []) {
    if (rule.source !== '/(.*)') continue
    const h = rule.headers.find(x => x.key.toLowerCase() === 'content-security-policy')
    if (h) return h.value
  }
  return null
}

/** Source list of one CSP directive (lower-cased name), or null if the directive is absent. */
export function cspDirective(csp, name) {
  for (const part of csp.split(';')) {
    const [directive, ...sources] = part.trim().split(/\s+/)
    if (directive && directive.toLowerCase() === name) return sources
  }
  return null
}

/** Inline event-handler attributes (onload=, onclick=…) in any tag — CSP blocks them all. */
export function inlineHandlers(html) {
  const out = []
  // Script/style bodies are not tags; drop them so code text can't produce false hits.
  const markup = html.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, m => m.slice(0, m.indexOf('>') + 1))
  for (const t of markup.matchAll(/<[a-zA-Z][^>]*>/g)) {
    for (const a of t[0].matchAll(/\s(on[a-z]+)\s*=/gi)) out.push({ attr: a[1], tag: t[0].slice(0, 120) })
  }
  return out
}

/**
 * Count "NaN" in built HTML — including when glued to a CSS unit (`NaNpx`, `NaNms`, `NaN%`),
 * which is what a mangled duration/length looks like. Only a letter/digit *before* it is
 * treated as part of another word.
 */
export function countNaN(html) {
  return html.match(/(?<![A-Za-z0-9_])NaN/g)?.length ?? 0
}

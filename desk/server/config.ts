/** The Desk's settings, from the environment. A missing or weak one stops everything (see index.ts). */
export interface Config {
  /** The Desk's own address, without a slash at the end. */
  deskUrl: string
  /** The website's address, without a slash at the end. */
  siteUrl: string
  secret: string
  /** Lower case. Read again on every request. */
  editors: string[]
  /** Only the plugin for trying it on your own computer sets this (dev.ts). */
  local?: boolean
}
export interface Settings extends Config {
  google: { id: string; secret: string }
  github: { token: string; repo: string; branch: string }
}

const origin = (v: string) => { try { const u = new URL(v); return u.protocol === 'https:' && u.origin === v.replace(/\/$/, '') } catch { return false } }
const list = (v: string) => v.split(',').map(s => s.trim().toLowerCase()).filter(Boolean)

const RULES: Record<string, (v: string) => boolean> = {
  DESK_URL: origin,
  SITE_URL: origin,
  // 32 random bytes are 43 characters or more once written down; a repeated letter is not random.
  SESSION_SECRET: v => v.length >= 43 && new Set(v).size >= 10,
  GOOGLE_CLIENT_ID: v => /^[\w-]+\.apps\.googleusercontent\.com$/.test(v),
  GOOGLE_CLIENT_SECRET: v => v.length >= 10,
  EDITORS: v => list(v).length > 0 && list(v).every(e => /^[^\s@,]+@[^\s@,]+\.[^\s@,]+$/.test(e)),
  // Only the kind of token that can be limited to one repository.
  GITHUB_TOKEN: v => /^github_pat_\w{20,}$/.test(v),
  GITHUB_REPO: v => /^[\w-]+\/[\w.-]+$/.test(v),
  CONTENT_BRANCH: v => /^[\w-][\w./-]*$/.test(v) && !/\.\.|\/\/|\/$/.test(v),
}

/** The settings, or the names of those that are missing or not good enough. */
export function readSettings(env: Record<string, string | undefined>): Settings | { wrong: string[] } {
  const get = (name: string) => (env[name] ?? '').trim()
  const wrong = Object.keys(RULES).filter(name => !RULES[name]!(get(name)))
  if (wrong.length) return { wrong }
  return {
    deskUrl: new URL(get('DESK_URL')).origin,
    siteUrl: new URL(get('SITE_URL')).origin,
    secret: get('SESSION_SECRET'),
    editors: list(get('EDITORS')),
    google: { id: get('GOOGLE_CLIENT_ID'), secret: get('GOOGLE_CLIENT_SECRET') },
    github: { token: get('GITHUB_TOKEN'), repo: get('GITHUB_REPO'), branch: get('CONTENT_BRANCH') },
  }
}

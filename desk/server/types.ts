/**
 * What the screens send and get (docs/decisions/0008-the-desk.md, "The Desk's API").
 * The screens may import this file: nothing of the server comes along.
 */
import type { Post, Problem, ToConfirm } from '../../src/content/schema'

export interface User { name: string; email: string }
export interface Session { user: User | null; siteUrl: string; local: boolean }

export interface Content {
  head: string
  docs: Record<string, { base: string; value: unknown }>
  posts: { slug: string; base: string; value: Post }[]
  toConfirm: { base: string | null; value: ToConfirm[] }
}

export type Change =
  | { kind: 'doc'; id: string; base: string; value: unknown }
  /** base null = a new post; value null = take the post down. */
  | { kind: 'post'; slug: string; base: string | null; value: unknown }

export interface Publish {
  changes: Change[]
  /** `data` is base64. A name is used once: a changed photograph gets a new name. */
  images: { name: string; data: string }[]
  confirmed: string[][]
}

/** One page, post or picture. */
export type Ref = { kind: 'doc'; id: string } | { kind: 'post'; slug: string } | { kind: 'image'; name: string }

/** Every answer that is not 2xx. 409 has `conflicts`, 422 has `problems`. */
export interface Failure {
  error: string
  conflicts?: (Ref & { title: string })[]
  problems?: (Ref & Problem)[]
}

export interface HistoryItem {
  id: string
  when: string
  who: string
  /** The pages and posts: “Calendar events”. */
  what: string[]
  /** What changed in them, in a few words each: “Prayer Night: starts”. Empty for a new post, a post taken down, and older changes. */
  details: string[]
  canUndo: boolean
}

/** One publish: the whole request may be 4 MB (two full-size photographs), because Vercel stops at 4.5 MB. */
export const LIMITS = { body: 4_200_000, changes: 20, images: 4, imageBytes: 1_500_000, confirmed: 100 } as const

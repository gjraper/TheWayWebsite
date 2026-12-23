/// <reference types="vite/client" />
/// <reference types="vitest/config" />

/** Year of the build, injected by vite.config.ts `define`. */
declare const __BUILD_YEAR__: number
/** Build date (YYYY-MM-DD, America/Chicago), injected by vite.config.ts `define`. Use for SSR initial state. */
declare const __BUILD_DATE__: string
/** Title, line and description of the pages, picked out of src/content/data by vite.config.ts. */
declare const __PAGES__: unknown
/** Is there a blog post to read? Without one there is no blog at all. */
declare const __BLOG__: boolean

/** Sundays (YYYY-MM-DD) without a service, from the build date on, picked out of the events by vite.config.ts. */
declare const __SUNDAYS_OFF__: string[]
/** Services beside the Sunday one, from the build date on, picked out of the events in the same way. */
declare const __SPECIAL_SERVICES__: import('./src/lib/calendar').SpecialService[]

/** Written by vite/blogPlugin.ts. */
declare module 'virtual:blog' {
  type PostFacts = Omit<import('./src/content/schema').Post, 'body'> & { slug: string }
  export const posts: PostFacts[]
  export const texts: Record<string, () => Promise<{ default: string }>>
}

interface ImportMetaEnv {
  /** Production origin, e.g. https://www.example.org — used for canonical + Open Graph URLs. */
  readonly VITE_SITE_URL?: string
}
interface ImportMeta {
  readonly env: ImportMetaEnv
}

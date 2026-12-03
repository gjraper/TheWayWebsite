/// <reference types="vite/client" />
/// <reference types="vitest/config" />

/** Year of the build, injected by vite.config.ts `define`. */
declare const __BUILD_YEAR__: number
/** Build date (YYYY-MM-DD, America/Chicago), injected by vite.config.ts `define`. Use for SSR initial state. */
declare const __BUILD_DATE__: string

interface ImportMetaEnv {
  /** Production origin, e.g. https://www.example.org — used for canonical + Open Graph URLs. */
  readonly VITE_SITE_URL?: string
}
interface ImportMeta {
  readonly env: ImportMetaEnv
}

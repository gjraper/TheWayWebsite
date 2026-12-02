/// <reference types="vite/client" />
/// <reference types="vitest/config" />

/** Year of the build, injected by vite.config.ts `define`. */
declare const __BUILD_YEAR__: number

interface ImportMetaEnv {
  /** Production origin, e.g. https://www.example.org — used for canonical + Open Graph URLs. */
  readonly VITE_SITE_URL?: string
}
interface ImportMeta {
  readonly env: ImportMetaEnv
}

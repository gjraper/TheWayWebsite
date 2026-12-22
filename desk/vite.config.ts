import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vitest/config'
import vue from '@vitejs/plugin-vue'
import { deskOnThisComputer } from './dev'

const SITE = fileURLToPath(new URL('..', import.meta.url))

export default defineConfig({
  plugins: [vue({ features: { optionsAPI: false } }), !process.env.VITEST && deskOnThisComputer()],
  resolve: {
    alias: [
      { find: '@', replacement: `${SITE}src` },
      // fonts.css points at the website's packages. On Vercel only the Desk's own are installed.
      { find: /^(?:\.\.\/)+node_modules\//, replacement: fileURLToPath(new URL('node_modules/', import.meta.url)) },
    ],
    // Files of the website that the Desk shares (src/lib, src/content) use the Desk's own packages.
    dedupe: ['vue', 'markdown-it'],
  },
  server: {
    port: 5210,
    strictPort: true,
    // Other pages on this computer may not read the Desk's answers.
    cors: false,
    fs: { allow: [SITE] },
    // Publishing writes these files; the page must not reload under the editor's hands.
    watch: { ignored: ['**/src/content/data/**', '**/src/content/blog/**', '**/public/images/blog/**'] },
  },
  // No data: addresses for fonts and pictures, they are not allowed by the Content-Security-Policy.
  build: { target: 'es2022', assetsInlineLimit: 0, outDir: 'dist', emptyOutDir: true },
  define: {
    __BUILD_YEAR__: JSON.stringify(new Date().getFullYear()),
    __BUILD_DATE__: JSON.stringify(new Date().toISOString().slice(0, 10)),
  },
  test: { environment: 'happy-dom', include: ['tests/**/*.test.ts'] },
})

import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

export default defineConfig({
  plugins: [vue()],
  define: {
    __BUILD_YEAR__: JSON.stringify(new Date().getFullYear()),
  },
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  build: {
    target: 'es2022',
    cssCodeSplit: true,
    assetsInlineLimit: 2048,
    reportCompressedSize: true,
  },
  ssgOptions: {
    script: 'async',
    formatting: 'minify',
    // about.html, sister-churches.html, 404.html (Vercel cleanUrls serves them at /about etc.)
    dirStyle: 'flat',
    includedRoutes: paths => [...paths.filter(p => !p.includes(':')), '/404'],
    // Inline critical CSS; don't preload every font face (font-display: swap handles it)
    beastiesOptions: { preload: 'swap', reduceInlineStyles: false, preloadFonts: false, inlineFonts: false },
  },
  test: {
    environment: 'happy-dom',
    include: ['tests/**/*.test.ts'],
  },
})

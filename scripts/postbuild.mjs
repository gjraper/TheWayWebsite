// After the build: remove build-only artefacts so they are never deployed publicly, and say which
// commit this is (the Desk reads version.json to tell an editor that a change is live).
import { rmSync, writeFileSync } from 'node:fs'
rmSync('dist/.vite', { recursive: true, force: true })
writeFileSync('dist/version.json', `${JSON.stringify({ commit: process.env.VERCEL_GIT_COMMIT_SHA || null })}\n`)
console.log('✓ postbuild: removed dist/.vite, wrote dist/version.json')

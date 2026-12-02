// Remove build-only artefacts so they are never deployed publicly.
import { rmSync } from 'node:fs'
rmSync('dist/.vite', { recursive: true, force: true })
console.log('✓ postbuild: removed dist/.vite')

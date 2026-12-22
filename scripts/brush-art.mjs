#!/usr/bin/env node
/**
 * Brush art — the ink textures of the site, painted in code (deterministic) and saved as
 * small alpha WebPs in public/images/art. They are used as CSS masks, so they take any colour.
 *
 *   node scripts/brush-art.mjs   (also run by `npm run images`)
 *
 *  brush-edge   torn, bristled horizontal edge: the top of every "ground" section
 *  brush-sweep  opaque → dry bristles → clear, left to right: wipes photographs into view
 *  brush-rule   one dry horizontal stroke: heading rules and the marks beside list items
 */
import { mkdir } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import sharp from 'sharp'

const OUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../public/images/art')

const hash = (x, y, s) => { const n = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453; return n - Math.floor(n) }
const fade = t => t * t * (3 - 2 * t)
function noise(x, y, s) {
  const xi = Math.floor(x), yi = Math.floor(y), u = fade(x - xi), v = fade(y - yi)
  const a = hash(xi, yi, s), b = hash(xi + 1, yi, s), c = hash(xi, yi + 1, s), d = hash(xi + 1, yi + 1, s)
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v
}
const fbm = (x, y, s) => noise(x, y, s) * 0.55 + noise(x * 2.1, y * 2.1, s + 1) * 0.3 + noise(x * 4.3, y * 4.3, s + 2) * 0.15
const smooth = (a, b, x) => fade(Math.min(1, Math.max(0, (x - a) / (b - a))))

async function paint(out, name, w, h, alpha, quality = 60) {
  const buf = Buffer.alloc(w * h * 4)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) buf[(y * w + x) * 4 + 3] = Math.round(255 * Math.min(1, Math.max(0, alpha(x, y))))
  await sharp(buf, { raw: { width: w, height: h, channels: 4 } }).webp({ quality: 10, alphaQuality: quality, effort: 6 }).toFile(path.join(out, `${name}.webp`))
}

/** Paint all three into `out` (default: public/images/art). */
export async function brushArt(out = OUT) {
  await mkdir(out, { recursive: true })
  // Bristles run along x; the stroke's upper edge wanders and breaks into dry streaks.
  await paint(out, 'brush-edge', 2400, 120, (x, y) => {
    const edge = 26 + 34 * fbm(x / 420, 0, 3) + 12 * Math.sin(x / 610)
    const streak = noise(x / 170, y / 2.6, 9)
    const dry = smooth(edge - 22, edge + 34, y + (streak - 0.5) * 46)
    return smooth(0.42, 0.62, dry * 0.72 + streak * 0.34) * smooth(2, 14, y + streak * 10)
  })
  // A mask three "photo widths" wide: solid | bristled head | nothing.
  await paint(out, 'brush-sweep', 1800, 600, (x, y) => {
    const t = x / 1800
    const lane = noise(0, y / 90, 5), fine = noise(x / 260, y / 3.2, 6), hair = noise(x / 90, y / 1.4, 7)
    const head = 0.5 + (lane - 0.5) * 0.12 + (fine - 0.5) * 0.17
    return smooth(0, 0.07, head - t + (hair - 0.5) * 0.07)
  }, 50)
  await paint(out, 'brush-rule', 900, 28, (x, y) => {
    const t = x / 900
    const mid = 14 + 2.2 * Math.sin(x / 150) + (fbm(x / 200, 1, 2) - 0.5) * 5
    const half = 7.5 * smooth(-0.02, 0.05, t) * (1 - 0.55 * smooth(0.55, 1, t))
    const body = smooth(half + 1.4, half - 0.6, Math.abs(y - mid))
    const dry = noise(x / 60, y / 1.5, 12)
    return body * smooth(t * 1.05 - 0.34, t * 1.05 - 0.2, dry + 0.12) * smooth(1, 0.985, t)
  })
}
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) await brushArt()

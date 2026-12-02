#!/usr/bin/env node
/**
 * Image pipeline — turns the high-resolution originals in assets-src/images
 * into web-ready, responsive assets in public/images.
 *
 *   npm run images
 *
 * Scenes  → {name}-{width}.{hash}.{avif,webp,jpg} at 640/960/1280/1600 px (never upscaled).
 *           The content hash makes the URLs immutable (safe to cache for a year);
 *           WebP is dropped for a photo when it is not smaller than the JPEG.
 * Logo    → transparent "ink" and "gilt" PNGs (palette PNG beats WebP here)
 * Icons   → favicon set + PWA manifest icons, palette-compressed PNG
 * Textures→ tiny pre-rendered paper/leather grain tiles. (Never use live SVG
 *           feTurbulence filters in CSS: they are re-rasterised constantly and
 *           made scrolling janky.)
 *
 * Outputs are committed so Vercel doesn't need to run sharp at build time.
 * The manifest written to src/content/images.generated.json tells the
 * <ResponsiveImage> component which widths exist for each scene.
 */
import { mkdir, readdir, copyFile, writeFile, readFile, rm, stat } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const SRC = path.join(ROOT, 'assets-src/images')
const OUT = path.join(ROOT, 'public/images')
const WIDTHS = [640, 960, 1280, 1600]

async function ensure(dir) { if (!existsSync(dir)) await mkdir(dir, { recursive: true }) }

async function scenes() {
  const dir = path.join(SRC, 'scenes')
  const out = path.join(OUT, 'scenes')
  await rm(out, { recursive: true, force: true }) // no stale widths/hashes left behind
  await ensure(out)
  const manifest = {}
  for (const file of (await readdir(dir)).filter(f => /\.(jpe?g|png)$/i.test(f))) {
    const name = file.replace(/\.[^.]+$/, '')
    const hash = createHash('sha1').update(await readFile(path.join(dir, file))).digest('hex').slice(0, 8)
    const img = sharp(path.join(dir, file)).rotate()
    const { width, height } = await img.metadata()
    const widths = [...new Set(WIDTHS.map(w => Math.min(w, width)))]
    const file_ = (w, ext) => path.join(out, `${name}-${w}.${hash}.${ext}`)
    let webpWins = true
    for (const w of widths) {
      const base = img.clone().resize({ width: w, withoutEnlargement: true })
      await base.clone().avif({ quality: 45, effort: 6 }).toFile(file_(w, 'avif'))
      await base.clone().webp({ quality: 66, effort: 6, smartSubsample: true }).toFile(file_(w, 'webp'))
      await base.clone().jpeg({ quality: 74, mozjpeg: true, progressive: true }).toFile(file_(w, 'jpg'))
      if ((await stat(file_(w, 'webp'))).size >= (await stat(file_(w, 'jpg'))).size) webpWins = false
    }
    if (!webpWins) for (const w of widths) await rm(file_(w, 'webp'))
    // tiny blurred placeholder (inlined as data URI by the component)
    const lqip = await img.clone().resize(24).blur(1.2).webp({ quality: 40 }).toBuffer()
    manifest[name] = {
      hash,
      widths,
      formats: webpWins ? ['avif', 'webp', 'jpg'] : ['avif', 'jpg'],
      width,
      height,
      aspect: +(width / height).toFixed(4),
      placeholder: `data:image/webp;base64,${lqip.toString('base64')}`,
    }
  }
  return manifest
}

async function logo() {
  const out = path.join(OUT, 'logo')
  await ensure(out)
  // Turn the white background into transparency: alpha = inverted luminance.
  // Trim the white margin around the lettering, then pad slightly.
  const trimmed = await sharp(path.join(SRC, 'logo/TheWayLogo.jpg')).trim({ background: '#ffffff', threshold: 40 }).toBuffer()
  const src = sharp(trimmed).resize({ width: 640 }).extend({ top: 16, bottom: 16, left: 16, right: 16, background: '#ffffff' }).greyscale()
  const alpha = await src.clone().negate().linear(1.6, -40).raw().toBuffer({ resolveWithObject: true })
  const { width, height } = alpha.info
  const ink = sharp({ create: { width, height, channels: 3, background: '#1b1410' } })
    .joinChannel(alpha.data, { raw: { width, height, channels: 1 } })
  await ink.clone().png({ palette: true, quality: 80, compressionLevel: 9 }).toFile(path.join(out, 'the-way-ink.png'))
  // light variant for dark (leather) surfaces
  const light = sharp({ create: { width, height, channels: 3, background: '#f3e7cf' } })
    .joinChannel(alpha.data, { raw: { width, height, channels: 1 } })
  await light.clone().png({ palette: true, quality: 80, compressionLevel: 9 }).toFile(path.join(out, 'the-way-gilt.png'))
  // social share card source
  await sharp(path.join(SRC, 'logo/TheWayLogo.jpg')).resize(480).jpeg({ quality: 78, mozjpeg: true })
    .toFile(path.join(out, 'the-way-480.jpg'))
}

async function icons() {
  const out = path.join(OUT, 'icons')
  await ensure(out)
  const src = path.join(SRC, 'icon/cross-512.png')
  const sizes = { 'favicon-32.png': 32, 'favicon-96.png': 96, 'apple-touch-icon.png': 180, 'icon-192.png': 192, 'icon-512.png': 512 }
  for (const [file, size] of Object.entries(sizes)) {
    let p = sharp(src).resize(size, size)
    if (file === 'apple-touch-icon.png') p = p.flatten({ background: '#f6eedd' }) // iOS ignores alpha
    await p.png({ palette: true, quality: 85, compressionLevel: 9 }).toFile(path.join(out, file))
  }
  await copyFile(path.join(SRC, 'icon/favicon.ico'), path.join(ROOT, 'public/favicon.ico'))
}

/** Deterministic noise so re-running the script doesn't churn the files. */
function noiseTile(size, seed, rgb, maxAlpha) {
  let s = seed >>> 0
  const rand = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296)
  const buf = Buffer.alloc(size * size * 4)
  for (let i = 0; i < size * size; i++) {
    buf[i * 4] = rgb[0]; buf[i * 4 + 1] = rgb[1]; buf[i * 4 + 2] = rgb[2]
    buf[i * 4 + 3] = Math.round(rand() ** 2.2 * maxAlpha)
  }
  return sharp(buf, { raw: { width: size, height: size, channels: 4 } })
}

async function textures() {
  const out = path.join(OUT, 'textures')
  await ensure(out)
  await noiseTile(160, 7, [92, 64, 28], 26).webp({ quality: 50, alphaQuality: 40 }).toFile(path.join(out, 'paper-grain.webp'))
  await noiseTile(160, 11, [0, 0, 0], 80).webp({ quality: 50, alphaQuality: 40 }).toFile(path.join(out, 'leather-grain.webp'))
}

const manifest = await scenes()
await textures()
await logo()
await icons()
await writeFile(path.join(ROOT, 'src/content/images.generated.json'), JSON.stringify(manifest, null, 2) + '\n')
console.log('✓ images optimised →', path.relative(ROOT, OUT))

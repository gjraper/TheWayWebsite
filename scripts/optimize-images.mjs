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
 * Logo    → the-way.svg (ink) and the-way-light.svg, from the traced lettering
 *           assets-src/images/logo/the-way.svg (traced once from TheWayLogo.jpg)
 * Art     → the brush textures, painted in code by scripts/brush-art.mjs. (Never use live
 *           SVG feTurbulence filters in CSS: they are re-rasterised constantly and
 *           make scrolling janky.)
 * Icons   → favicon set + PWA manifest icons, palette-compressed PNG
 *
 * Outputs are committed so Vercel doesn't need to run sharp at build time.
 * The manifest written to src/content/images.generated.json tells the
 * <ResponsiveImage> component which widths exist for each scene.
 */
import { mkdir, readdir, copyFile, writeFile, readFile, rm, stat } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { fileURLToPath, pathToFileURL } from 'node:url'
import sharp from 'sharp'
import { brushArt } from './brush-art.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const SRC = path.join(ROOT, 'assets-src/images')
const OUT = path.join(ROOT, 'public/images')
const WIDTHS = [640, 960, 1280, 1600]
/** --light in src/assets/styles/tokens.css: the logo on the night sky. */
const LIGHT = '#f3f7f6'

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

/** The lettering in ink (as drawn) and in light. `out` can be changed for a dry run. */
export async function logo(out = path.join(OUT, 'logo')) {
  await ensure(out)
  const svg = await readFile(path.join(SRC, 'logo/the-way.svg'), 'utf8')
  const parts = svg.split('<path ')
  if (parts.length !== 2 || /\sfill="/.test(svg)) throw new Error('logo/the-way.svg: expected a single <path> without a fill')
  await writeFile(path.join(out, 'the-way.svg'), svg)
  await writeFile(path.join(out, 'the-way-light.svg'), parts.join(`<path fill="${LIGHT}" `))
}

async function icons() {
  const out = path.join(OUT, 'icons')
  await ensure(out)
  const src = path.join(SRC, 'icon/cross-512.png')
  const sizes = { 'favicon-32.png': 32, 'favicon-96.png': 96, 'apple-touch-icon.png': 180, 'icon-192.png': 192, 'icon-512.png': 512 }
  for (const [file, size] of Object.entries(sizes)) {
    let p = sharp(src).resize(size, size)
    if (file === 'apple-touch-icon.png') p = p.flatten({ background: '#ffffff' }) // iOS ignores alpha
    await p.png({ palette: true, quality: 85, compressionLevel: 9 }).toFile(path.join(out, file))
  }
  await copyFile(path.join(SRC, 'icon/favicon.ico'), path.join(ROOT, 'public/favicon.ico'))
}

/** Only when run as a script, so the steps can be imported and tried on their own. */
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const manifest = await scenes()
  await logo()
  await brushArt()
  await icons()
  await writeFile(path.join(ROOT, 'src/content/images.generated.json'), JSON.stringify(manifest, null, 2) + '\n')
  console.log('✓ images optimised →', path.relative(ROOT, OUT))
}

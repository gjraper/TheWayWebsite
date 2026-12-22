/**
 * Letters "Praise & Worship" in the hand of the logo.
 *
 * W, a, e and h are the logo's own (taken from public/images/logo/the-way.svg); the letters it
 * does not have (P r i s & o p) are drawn here with the same brush: centre lines with a width at
 * every point, heavy going down, thin coming up. Everything is in the logo's units, so at the
 * same scale the weight matches the logo above it.
 *
 * Writes public/images/logo/praise-worship-light.svg and src/components/lettering.ts (the pen's path,
 * which TheLettering.vue uses to write the words). Run: node scripts/lettering.mjs
 */
import { readFileSync, writeFileSync } from 'node:fs'

const root = new URL('..', import.meta.url)
const at = p => new URL(p, root)
const logo = readFileSync(at('public/images/logo/the-way.svg'), 'utf8').match(/ d="([^"]+)"/)[1]
const parts = logo.split(/(?=M )/).map(s => s.trim()).filter(Boolean)
const boxOf = (s) => {
  const n = s.match(/-?[\d.]+/g).map(Number)
  const xs = n.filter((_, i) => i % 2 === 0), ys = n.filter((_, i) => i % 2)
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]
}
/** Every piece of the logo's outline that lies inside the box (letters with their holes and streaks). */
const cut = (x0, y0, x1, y1) => parts.filter((s) => { const b = boxOf(s); return b[0] >= x0 && b[1] >= y0 && b[2] <= x1 && b[3] <= y1 }).join(' ')

// Letters: advance width, strokes [x, y, width] with the baseline at 0 and y down; `art` = the logo's own shape.
const real = {
  W: { art: parts[0] + ' ' + cut(484, 190, 640, 330), ox: 459, base: 612, w: 226, pen: [
    { d: 'M484 304 C484 272 500 262 526 270 S580 258 570 243 S540 250 530 290 S474 470 470 516 S488 556 512 520 S584 380 608 300', w: 44 },
    { d: 'M606 300 C586 400 552 520 556 580 S588 632 616 596 S664 400 662 205 C686 220 712 214 742 196', w: 44 },
  ] },
  a: { art: cut(670, 415, 915, 730), clip: 'M660 400H772L762 480L756 575H660Z', ox: 674, base: 549, w: 92, pen: [
    { d: 'M750 442 C742 424 716 424 700 460 S680 540 700 544 S738 490 748 446 S734 548 762 556 L790 528', w: 42 },
  ] },
  h: { art: cut(190, 318, 370, 600), clip: 'M180 300H300V560L306 600H180Z', ox: 196, base: 588, w: 100, pen: [
    { d: 'M203 428 C214 380 226 340 246 334 S264 350 252 380 C236 420 214 480 206 600', w: 50 },
    { d: 'M208 570 C226 510 256 442 282 440 S290 470 280 510 S272 580 304 590', w: 44 },
  ] },
  e: { art: cut(190, 318, 385, 600), clip: 'M306 460H400V610H296L300 578Z', ox: 304, base: 590, w: 74, pen: [
    { d: 'M300 588 C330 570 348 530 352 494 S332 470 318 500 S304 580 332 592 S368 580 384 562', w: 44 },
  ] },
}
const drawn = {
  P: { w: 136, s: [
    [[42, -336, 24], [33, -230, 30], [19, -110, 31], [6, 4, 28]],
    [[-30, -290, 5], [-4, -322, 11], [46, -345, 15], [98, -336, 23], [124, -290, 31], [108, -226, 25], [70, -186, 13], [30, -168, 6]],
  ], streaks: [[[37, -262], [24, -118], 2.6], [[27, -205], [15, -48], 2]] },
  r: { w: 80, s: [
    [[26, -130, 21], [18, -70, 28], [7, 1, 26]],
    [[12, -30, 6], [28, -82, 8], [48, -118, 13], [66, -127, 20], [80, -112, 23]],
  ] },
  i: { w: 58, s: [
    [[28, -126, 21], [17, -66, 29], [12, -22, 25], [22, -3, 13], [38, -10, 7], [54, -34, 4]],
    [[45, -186, 12], [37, -164, 22]],
  ] },
  s: { w: 76, s: [
    [[78, -110, 19], [62, -128, 12], [40, -120, 16], [34, -94, 24], [48, -62, 29], [54, -30, 26], [38, -5, 16], [14, -3, 10], [-4, -20, 14]],
  ] },
  o: { w: 88, s: [
    [[62, -121, 11], [36, -113, 19], [16, -74, 29], [12, -30, 28], [30, -4, 16], [54, -22, 13], [72, -62, 20], [74, -98, 20], [62, -119, 13]],
    [[68, -108, 9], [86, -103, 7], [106, -114, 4]],
  ] },
  p: { w: 100, s: [
    [[32, -132, 21], [21, -40, 29], [6, 60, 29], [-8, 132, 22]],
    [[12, -14, 6], [30, -76, 8], [54, -120, 14], [78, -119, 24], [84, -74, 30], [66, -22, 22], [40, -1, 12], [16, -10, 5]],
  ], streaks: [[[20, -8], [5, 88], 2.4]] },
  '&': { w: 150, s: [
    [[142, 0, 12], [108, -36, 24], [68, -104, 29], [48, -172, 25], [58, -222, 14], [84, -232, 11], [94, -198, 17], [72, -150, 14], [30, -98, 13], [6, -46, 28], [26, -5, 23], [68, -6, 13], [108, -52, 8], [132, -108, 4]],
  ] },
}

const f = n => +n.toFixed(1)
/** Catmull-Rom through the points; the width goes along. */
function spline(p) {
  const out = []
  for (let i = 0; i < p.length - 1; i++) {
    const [a, b, c, d] = [p[i - 1] ?? p[i], p[i], p[i + 1], p[i + 2] ?? p[i + 1]]
    for (let k = 0; k < 14; k++) {
      const t = k / 14
      out.push([0, 1, 2].map(j => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3)))
    }
  }
  return [...out, p.at(-1)]
}
const poly = pts => `M${pts.map(p => `${f(p[0])} ${f(p[1])}`).join('L')}Z`
/** The brush: two sides of the centre line, never quite even, cut off flat like a chisel tip. */
function brush(points, seed) {
  const c = spline(points), left = [], right = []
  c.forEach(([x, y, w], i) => {
    const [ax, ay] = c[Math.max(0, i - 1)], [bx, by] = c[Math.min(c.length - 1, i + 1)]
    const l = Math.hypot(bx - ax, by - ay) || 1, nx = -(by - ay) / l, ny = (bx - ax) / l
    const wob = Math.sin(i * 0.13 + seed * 2.3) * 0.7
    left.push([x + nx * (w / 2 + wob), y + ny * (w / 2 + wob)])
    right.push([x - nx * (w / 2 - wob), y - ny * (w / 2 - wob)])
  })
  // Worn corners: each end is a flat cut with its two edges rubbed off.
  const cap = (a, b, dx, dy, w) => [0.1, 0.3, 0.7, 0.9].map((t) => {
    const out = Math.sin(t * Math.PI) ** 0.6 * Math.min(5, w * 0.24)
    return [a[0] + (b[0] - a[0]) * t + dx * out, a[1] + (b[1] - a[1]) * t + dy * out]
  })
  const dir = (p, q) => { const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; return [(q[0] - p[0]) / l, (q[1] - p[1]) / l] }
  const [sx, sy] = dir(c[1], c[0]), [ex, ey] = dir(c.at(-2), c.at(-1))
  const last = cap(left.at(-1), right.at(-1), ex, ey, c.at(-1)[2]), first = cap(right[0], left[0], sx, sy, c[0][2])
  return poly([...left, ...last, ...right.reverse(), ...first])
}
/** A dry streak: a sliver wound the other way, so it is a hole. */
const streak = ([a, b, w]) => {
  const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
  return poly([a, [mid[0] + w, mid[1]], b, [mid[0] - w, mid[1]]])
}
const centre = (p, x, y) => `M${spline(p).filter((_, i, all) => i % 7 === 0 || i === all.length - 1).map(q => `${Math.round(q[0] + x)} ${Math.round(q[1] + y)}`).join('L')}`
const length = p => spline(p).reduce((s, q, i, all) => i ? s + Math.hypot(q[0] - all[i - 1][0], q[1] - all[i - 1][1]) : 0, 0)
const roughLength = (d) => { const n = d.match(/-?\d+/g).map(Number); let s = 0; for (let i = 2; i < n.length; i += 2) s += Math.hypot(n[i] - n[i - 2], n[i + 1] - n[i - 1]); return s * 0.95 }

// [letter, nudge right before it, lift]
const words = [['P'], ['r', -36], ['a', 2], ['i', 4], ['s', 6], ['e', 7], ['&', 56], ['W', 44, 6], ['o', -8], ['r', 12], ['s', 6], ['h', 8], ['i', 0], ['p', 10]]

let x = 40, art = '', clips = ''
const base = 440, pen = []
words.forEach(([c, nudge = 0, drop = 0], n) => {
  x += nudge
  const y = base + drop
  const own = real[c]
  if (own) {
    const tx = f(x - own.ox), ty = f(y - own.base)
    if (own.clip) clips += `<clipPath id="c${n}"><path d="${own.clip}"/></clipPath>`
    art += `<g transform="translate(${tx} ${ty})"><path fill-rule="evenodd" d="${own.art}"${own.clip ? ` clip-path="url(#c${n})"` : ''}/></g>`
    for (const s of own.pen) pen.push({ d: s.d, w: s.w, x: tx, y: ty, l: roughLength(s.d) })
    x += own.w
  } else {
    const g = drawn[c]
    art += `<path transform="translate(${f(x)} ${y})" d="${g.s.map((s, i) => brush(s, n * 3 + i)).join('')}${(g.streaks ?? []).map(streak).join('')}"/>`
    for (const s of g.s) pen.push({ d: centre(s, 0, 0), w: Math.round(Math.max(...s.map(q => q[2])) + 14), x: f(x), y, l: length(s) })
    x += g.w
  }
})
const box = [0, 0, Math.ceil(x + 20), 600]
const svg = fill => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box.join(' ')}"><defs>${clips}</defs><g fill="${fill}">${art}</g></svg>\n`
writeFileSync(at('public/images/logo/praise-worship-light.svg'), svg('#f3f7f6'))

const total = pen.reduce((s, p) => s + p.l, 0)
let sum = 0
const strokes = pen.map((p) => { const s = { d: p.d, w: p.w, x: p.x, y: p.y, at: +(sum / total).toFixed(3), len: +(p.l / total).toFixed(3) }; sum += p.l; return s })
writeFileSync(at('src/components/lettering.ts'), `/** Made by scripts/lettering.mjs — do not edit by hand. The path of the pen through these words. */\nexport const letteringWords = 'Praise & Worship'\nexport const letteringBox = '${box.join(' ')}'\nexport const letteringSize = { width: ${box[2]}, height: ${box[3]} }\nexport const letteringStrokes = ${JSON.stringify(strokes).replace(/\},/g, '},\n')}\n`)
console.log(`praise-worship-light.svg ${(svg('#f3f7f6').length / 1024).toFixed(1)} KB, ${strokes.length} strokes, ${box.join(' ')}`)

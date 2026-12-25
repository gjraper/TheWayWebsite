<script setup lang="ts">
import { useId } from 'vue'

/**
 * The logo, written by hand: eight pen strokes uncover the real lettering in the order a hand
 * would make them (pure CSS, so it plays before JavaScript). `written` = play the writing.
 * `line` = the footer's: the line that ran down the page arrives as the stem of the T, and
 * src/light/line.ts sets data-pen; until then, and without scripts, the logo stands finished.
 * The lettering itself is a cached SVG file traced from assets-src/images/logo/TheWayLogo.jpg.
 */
withDefaults(defineProps<{ label: string; written?: 'load' | 'line'; tone?: 'light' | 'ink' }>(), { tone: 'light' })
const pen = useId()

/** Centre lines of the strokes in the logo's own coordinates: path, brush width, start and length (share of the whole). */
const strokes = [
  { d: 'M198 206 C190 330 170 480 153 612', w: 62, at: 0, len: 0.13 },
  { d: 'M24 284 C150 278 300 276 400 270 S470 262 500 257', w: 50, at: 0.12, len: 0.13 },
  { d: 'M203 428 C214 380 226 340 246 334 S264 350 252 380 C236 420 214 480 206 596', w: 48, at: 0.27, len: 0.1 },
  { d: 'M208 570 C226 510 256 442 282 440 S290 470 280 510 S272 580 298 582 S346 520 352 494 S332 470 318 500 S304 580 332 592 S368 580 384 562', w: 40, at: 0.36, len: 0.14 },
  { d: 'M484 304 C484 272 500 262 526 270 S580 258 570 243 S540 250 530 290 S474 470 470 516 S488 556 512 520 S584 380 608 300', w: 40, at: 0.51, len: 0.15 },
  { d: 'M606 300 C586 400 552 520 556 580 S588 632 616 596 S664 400 662 205 C686 220 712 214 742 196', w: 40, at: 0.64, len: 0.14 },
  { d: 'M750 442 C742 424 716 424 700 460 S680 540 700 544 S738 490 748 446 S734 548 762 556 L790 528', w: 38, at: 0.77, len: 0.09 },
  { d: 'M803 430 C796 480 780 540 796 556 S838 500 850 434 C846 500 836 560 806 626 S726 722 700 714 S696 654 742 624 S860 590 916 580', w: 40, at: 0.85, len: 0.15 },
]
</script>

<template>
  <svg class="logo" :class="written && `logo--${written}`" :data-way-logo="written === 'line' ? '' : undefined" viewBox="20 184 900 548" role="img" :aria-label="label">
    <defs v-if="written">
      <mask :id="pen" maskUnits="userSpaceOnUse" x="0" y="160" width="960" height="600">
        <path
          v-for="(s, i) in strokes" :key="i" class="logo__pen" :d="s.d" pathLength="1"
          :stroke-width="s.w" :style="{ '--at': s.at, '--len': s.len }"
        />
      </mask>
    </defs>
    <image
      :href="tone === 'light' ? '/images/logo/the-way-light.svg' : '/images/logo/the-way.svg'"
      x="20" y="184" width="900" height="548" :mask="written ? `url(#${pen})` : undefined"
    />
  </svg>
</template>

<style scoped>
.logo { width: 100%; height: auto; overflow: visible; }
.logo__pen { fill: none; stroke: white; }
[data-motion='full'] .logo--load .logo__pen {
  stroke-dasharray: 1 1.2;
  animation: write calc(var(--dur-write) * var(--len)) calc(350ms + var(--dur-write) * var(--at)) var(--ease-pen) backwards;
}
/* Written by the line: pen down at once, stroke after stroke; scrolled back, the ink runs back into the line. */
.logo[data-pen] .logo__pen {
  stroke-dasharray: 1 1.2;
  stroke-dashoffset: 1.01;
  transition: stroke-dashoffset 90ms calc(420ms * (1 - var(--at) - var(--len))) linear;
}
.logo[data-pen='written'] .logo__pen {
  stroke-dashoffset: 0;
  transition: stroke-dashoffset calc(var(--dur-write) * var(--len)) calc(var(--dur-write) * var(--at)) var(--ease-pen);
}
.logo[data-pen='written'] .logo__pen:first-child { transition-timing-function: var(--ease-out); }
/* On the white ground of a light contrast theme the light logo would not be seen. (The one on Home stands on the sky, which stays night, as soon as that is painted.) */
@media (forced-colors: active) and (prefers-color-scheme: light) {
  .logo { filter: brightness(0); }
  .has-sky .logo--load { filter: none; }
}
@media print { .logo .logo__pen { stroke-dasharray: none !important; stroke-dashoffset: 0 !important; transition: none !important; animation: none !important; } }
@keyframes write { from { stroke-dashoffset: 1.01; } }
</style>

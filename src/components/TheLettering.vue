<script setup lang="ts">
import { useId } from 'vue'
import { letteringBox, letteringSize, letteringStrokes } from './lettering'

/**
 * “Praise & Worship” in the hand of the logo, written after it (pure CSS, like TheLogo).
 * It is a picture of fixed words: made by scripts/lettering.mjs. HomePage shows it only while
 * the title in src/content still says exactly that, and plain type otherwise.
 */
defineProps<{ label: string }>()
const pen = useId()
</script>

<template>
  <svg class="lettering" :viewBox="letteringBox" role="img" :aria-label="label">
    <defs>
      <mask :id="pen" maskUnits="userSpaceOnUse" x="0" y="0" :width="letteringSize.width" :height="letteringSize.height">
        <path
          v-for="(s, i) in letteringStrokes" :key="i" class="lettering__pen" :d="s.d" pathLength="1"
          :transform="`translate(${s.x} ${s.y})`" :stroke-width="s.w" :style="{ '--at': s.at, '--len': s.len }"
        />
      </mask>
    </defs>
    <image
      href="/images/logo/praise-worship-light.svg" x="0" y="0"
      :width="letteringSize.width" :height="letteringSize.height" :mask="`url(#${pen})`"
    />
  </svg>
</template>

<style scoped>
.lettering { display: block; width: 100%; height: auto; overflow: visible; }
.lettering__pen { fill: none; stroke: white; stroke-linecap: round; stroke-linejoin: round; }
/* The pen lifts off the y of “Way” and goes straight on. A round tip would show as a dot before
   its stroke begins, so each stroke is hidden until its turn. */
[data-motion='full'] .lettering__pen {
  --turn: calc(var(--lettering-start, 1800ms) + var(--dur-lettering) * var(--at));
  stroke-dasharray: 1 1.2;
  animation:
    letter calc(var(--dur-lettering) * var(--len) + 60ms) var(--turn) linear backwards,
    pen-down 1ms var(--turn) backwards;
}
@keyframes letter { from { stroke-dashoffset: 1; } }
@keyframes pen-down { from { visibility: hidden; } }
/* Without the painted sky the ground of a light contrast theme is white, like the lettering (see TheLogo.vue). */
@media (forced-colors: active) and (prefers-color-scheme: light) { :root:not(.has-sky) .lettering { filter: brightness(0); } }
@media print { .lettering__pen { stroke-dasharray: none !important; animation: none !important; } }
</style>

<script setup lang="ts">
import type { PostImage } from '@/content/schema'

/**
 * A blog post's photograph. The ground laps over its top and bottom with the brushed edge, so it
 * needs the ground (--bg) around it. `crop` = the same shape for every photograph (the list);
 * otherwise it keeps its own, tall ones no higher than the screen and small ones no larger than they
 * are, and fills the room it is given (--full).
 */
defineProps<{ image: PostImage; crop?: boolean; priority?: boolean }>()
</script>

<template>
  <div class="photo" :class="{ 'photo--crop': crop }" :style="{ '--w': image.width, '--h': image.height }" data-reveal="sweep">
    <img :src="image.src" :alt="image.alt" :width="image.width" :height="image.height" :loading="priority ? 'eager' : 'lazy'" :fetchpriority="priority ? 'high' : 'auto'" decoding="async">
  </div>
</template>

<style scoped>
.photo { --edge: clamp(18px, 3vw, 44px); position: relative; z-index: 2; overflow: hidden; width: min(var(--full, 100%), 92svh * var(--w) / var(--h), 1px * var(--w)); }
.photo img { width: 100%; height: auto; background: var(--bg-sunk); }
.photo--crop { width: auto; }
.photo--crop img { height: auto; aspect-ratio: 16 / 10; object-fit: cover; }
.photo::before, .photo::after {
  content: '';
  position: absolute;
  inset-inline: -1px;
  bottom: -1px;
  z-index: 1;
  height: var(--edge);
  background: var(--bg);
  mask: var(--brush-edge) 30% 100% / max(100%, 900px) 100% no-repeat;
  pointer-events: none;
}
.photo::before { inset-block: -1px auto; mask-position-x: 80%; transform: scale(-1); }
@media print { .photo:not(.photo--crop) img { width: auto; } } /* base.css limits its height: it keeps its shape */
</style>

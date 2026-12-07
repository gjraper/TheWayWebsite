<script setup lang="ts">
// The data-motion* attributes are hooks for the lazy motion layer (src/motion); they change
// nothing by themselves.
defineProps<{ cite?: string; size?: 'normal' | 'large' }>()
</script>

<template>
  <figure class="red-letter" :class="`red-letter--${size ?? 'normal'}`" data-motion="red-letter">
    <blockquote><p data-motion-part="text"><slot /></p></blockquote>
    <figcaption v-if="cite" data-motion-part="cite">— {{ cite }}</figcaption>
  </figure>
</template>

<style scoped>
.red-letter {
  position: relative;
  /* + 2px: the rubric bar, drawn by ::before below instead of a border */
  padding-inline-start: calc(var(--space-m) + 2px);
  color: var(--rubric);
  font-style: italic;
  font-size: var(--step-1);
  line-height: 1.5;
  text-wrap: pretty;
}
/* The rubric bar is a pseudo-element so the motion layer can draw it down with a transform
   alone (it tweens --rl-bar on the figure; the bar rests at 1). */
.red-letter::before {
  content: '';
  position: absolute;
  inset-block: 0;
  inset-inline-start: 0;
  width: 2px;
  background: color-mix(in oklab, var(--rubric) 70%, transparent);
  transform: scaleY(var(--rl-bar, 1));
  transform-origin: top;
}
/* Backgrounds are dropped in forced-colours mode (the bar used to be a border). */
@media (forced-colors: active) {
  .red-letter::before { background: CanvasText; }
}
.red-letter--large {
  font-family: var(--font-display);
  font-size: var(--step-2);
  font-weight: 500;
  line-height: 1.3;
}
.red-letter figcaption {
  margin-block-start: var(--space-2xs);
  font-family: var(--font-ui);
  font-style: normal;
  font-size: var(--step--2);
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: var(--ink-muted);
}
</style>

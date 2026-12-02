<script setup lang="ts">
defineProps<{ cite?: string; size?: 'normal' | 'large' }>()
</script>

<template>
  <figure class="red-letter" :class="`red-letter--${size ?? 'normal'}`">
    <blockquote><p><slot /></p></blockquote>
    <figcaption v-if="cite">— {{ cite }}</figcaption>
  </figure>
</template>

<style scoped>
.red-letter {
  position: relative;
  padding-inline-start: var(--space-m);
  border-inline-start: 2px solid color-mix(in oklab, var(--rubric) 70%, transparent);
  color: var(--rubric);
  font-style: italic;
  font-size: var(--step-1);
  line-height: 1.5;
  text-wrap: pretty;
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

<script setup lang="ts">
import ResponsiveImage from './ResponsiveImage.vue'
import type { ImageName } from '@/content/images'

defineProps<{
  image: ImageName
  alt: string
  numeral: string
  caption: string
  credit?: string
  priority?: boolean
}>()
</script>

<template>
  <figure class="plate">
    <div class="plate__frame">
      <ResponsiveImage :name="image" :alt="alt" :priority="priority" />
    </div>
    <figcaption class="plate__caption">
      <span class="plate__numeral">Plate {{ numeral }}</span>
      <span class="plate__text">{{ caption }}</span>
      <span v-if="credit" class="plate__credit">{{ credit }}</span>
    </figcaption>
  </figure>
</template>

<style scoped>
.plate {
  margin-block: var(--space-xl);
}
.plate__frame {
  padding: clamp(0.35rem, 1vw, 0.6rem);
  border: 1px solid var(--gilt);
  outline: 1px solid color-mix(in oklab, var(--gilt) 45%, transparent);
  outline-offset: 3px;
  background: var(--paper-bright);
}
.plate__frame :deep(img) {
  filter: sepia(0.12) saturate(0.92) contrast(1.02);
}
.plate__caption {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  align-items: baseline;
  gap: 0.25em 0.75em;
  margin-block-start: var(--space-s);
  text-align: center;
  font-style: italic;
  color: var(--ink-soft);
  font-size: var(--step--1);
}
.plate__numeral {
  font-family: var(--font-ui);
  font-style: normal;
  font-size: var(--step--2);
  letter-spacing: 0.16em;
  text-transform: uppercase;
  color: var(--rubric);
}
.plate__credit {
  flex-basis: 100%;
  font-size: var(--step--2);
  color: var(--ink-muted);
}
</style>

<script setup lang="ts">
import { visit } from '@/content/pages/visit'

/** Questions: native <details>, set large. The mark is two brush strokes; opening lays one down. */
</script>

<template>
  <div class="faq">
    <details v-for="(item, i) in visit.faq.items" :key="i" class="faq__item">
      <summary class="faq__q heading heading--m">{{ item.q }}<span class="faq__mark" aria-hidden="true" /></summary>
      <p class="faq__a lead">{{ item.a }}</p>
    </details>
  </div>
</template>

<style scoped>
.faq { interpolate-size: allow-keywords; border-block-start: 1px solid var(--rule); }
.faq__item { border-block-end: 1px solid var(--rule); }
.faq__q {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--s-5);
  min-height: var(--touch);
  padding-block: clamp(1.1rem, 2.2vw, 2rem);
  cursor: pointer;
  list-style: none;
  text-wrap: pretty;
  transition: color var(--dur-1);
}
.faq__q::-webkit-details-marker { display: none; }
.faq__q:hover, .faq__item[open] > .faq__q { color: var(--accent); }

.faq__q:focus-visible { outline-offset: -2px; }

.faq__mark { position: relative; flex: none; width: 1.1em; height: 1.1em; }
.faq__mark::before, .faq__mark::after {
  content: '';
  position: absolute;
  inset: 36% 0;
  background: var(--dawn);
  mask: var(--brush-rule) 50% 50% / 100% 100% no-repeat;
}
.faq__mark::after { transform: rotate(-94deg); }
.faq__item[open] .faq__mark::after { transform: rotate(0deg); }
@media (forced-colors: active) { .faq__mark::before, .faq__mark::after { background: CanvasText; } }

.faq__a { max-width: 30em; padding-block: var(--s-2) clamp(1.6rem, 3vw, 2.75rem); }

[data-motion='full'] .faq__mark::after { transition: transform var(--dur-2) var(--ease-out); }
[data-motion='full'] .faq__item::details-content {
  block-size: 0;
  overflow-y: clip;
  opacity: 0;
  transition: block-size var(--dur-2) var(--ease-out), opacity var(--dur-2) linear, content-visibility var(--dur-2) allow-discrete;
}
[data-motion='full'] .faq__item[open]::details-content { block-size: auto; opacity: 1; }
</style>

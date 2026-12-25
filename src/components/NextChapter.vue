<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import { neighbours, chapters } from '@/content/chapters'
import { ui } from '@/content/ui'
import SplitText from './SplitText.vue'

/**
 * The line leads here: a full-width door to the next chapter (the last one leads home).
 * `ground` = right after a morning sky: solid night with a torn edge, so the sky behind the page
 * need not fall from nine o'clock to the dark while the morning is still being read.
 */
defineProps<{ ground?: boolean }>()
const route = useRoute()
const next = computed(() => neighbours(route.path).next ?? chapters[0]!)
</script>

<template>
  <RouterLink :to="next.path" class="next-chapter" :class="ground && 'next-chapter--ground ground ground--torn'" :data-sky="ground ? undefined : '0.16,0.3'" data-tone="night">
    <span class="next-chapter__way" data-way="93,0" data-way-s="97,0" aria-hidden="true" />
    <span class="next-chapter__in over">
      <span class="ui next-chapter__label">{{ ui.next }}</span>
      <SplitText class="poster poster--l next-chapter__title" data-reveal="words" :text="next.id === 'home' ? ui.nav.welcome : next.title" />
    </span>
    <span class="next-chapter__way next-chapter__way--mid" data-way="94" data-way-s="0 own" aria-hidden="true" />
    <span class="next-chapter__way next-chapter__way--end" data-way="50" data-way-s="0 own" aria-hidden="true" />
  </RouterLink>
</template>

<style scoped>
.next-chapter {
  position: relative;
  display: grid;
  align-items: center;
  min-height: 92svh;
  padding: var(--s-9) var(--gutter);
  color: var(--fg);
  text-decoration: none;
  overflow-x: clip;
}
/* The door is larger than the screen, so nobody could see a ring around it: the words wear it. */
.next-chapter:focus-visible { outline: none; }
.next-chapter:focus-visible .next-chapter__in { outline: 2px solid var(--focus); outline-offset: 0.75rem; border-radius: 2px; }
.next-chapter--ground { background: linear-gradient(var(--night) 45%, var(--night-2)); }
.next-chapter__label { display: block; margin-block-end: var(--s-4); font-size: var(--t-l); color: var(--accent); }
.next-chapter__title { display: block; transition: transform var(--dur-3) var(--ease-out); }
.next-chapter:hover .next-chapter__title { transform: translateX(1.5vw); }
.next-chapter__way { position: absolute; top: 2rem; left: 0; width: 1px; height: 1px; } /* (not at the very edge: the turn before it needs the height) */
.next-chapter__way--mid { top: 62%; }
.next-chapter__way--end { top: 86%; }
/* phones: over the title to the left, down beside it, and under it to the far side */
@media (max-width: 47.99rem) {
  .next-chapter__label { font-weight: 700; } /* small words on the brightest part of the sky */
  .next-chapter__way--mid { left: 2.4%; top: calc(50% - 6.5rem); }
  .next-chapter__way--end { left: 2.4%; top: calc(50% + 5.5rem); }
}
@media (min-width: 48rem) and (max-height: 40rem) { .next-chapter__way--mid { top: 70%; } }
/* a phone held sideways, or a window as wide for its height: down the near side of the title and across below it, with a little more ground, or the turns are sharp points */
@media (max-height: 30rem), (max-width: 47.99rem) and (min-aspect-ratio: 7/10) {
  .next-chapter { --foot: calc(var(--s-9) + 3rem); padding-block-end: var(--foot); }
  .next-chapter__way--mid { left: 97%; top: calc(100% - var(--foot) + 0.5rem); }
  .next-chapter__way--end { left: 54%; top: calc(100% - 3.5rem); }
}
</style>

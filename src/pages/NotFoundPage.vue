<script setup lang="ts">
import { RouterLink } from 'vue-router'
import { ui } from '@/content/ui'
import { usePageMeta } from '@/composables/usePageMeta'
import SplitText from '@/components/SplitText.vue'
import IconArrow from '@/components/icons/IconArrow.vue'

usePageMeta({
  title: ui.notFound.metaTitle,
  path: '/404',
  description: ui.notFound.metaDescription,
  noindex: true,
})

/** The line turns round twice, like someone looking for the way: points ("x,y" in %) on the .orbit square. */
const orbit = [
  '1,40', '7,70', '28,92', '57,98', '86,81', '98,48', '83,14', '50,1', '16,13',
  '-4,48', '11,86', '48,104', '86,98',
]
</script>

<template>
  <!-- Night, and the line has lost its way: it wanders, turns round twice and leaves the page. -->
  <section class="lost" data-sky="0.05" data-tone="night" aria-labelledby="page-title">
    <span class="way way--in" data-way="0 own" data-way-s="-6" aria-hidden="true" />
    <span class="way way--down" data-way="0 own" data-way-s="30" aria-hidden="true" />
    <span class="orbit" aria-hidden="true"><span v-for="at in orbit" :key="at" :data-way="`${at} own`" /></span>
    <span class="way way--out" data-way="106" data-way-s="108" aria-hidden="true" />
    <!-- It stays away until the reader scrolls on: no loose end waits on the first screen. -->
    <span class="way way--away" data-way="108" data-way-s="110" aria-hidden="true" />
    <!-- low windows, and those hardly wide enough for two columns: over the first words of the footer, not through them -->
    <span class="way way--over" data-way="60" aria-hidden="true" />
    <div class="over lost__in">
      <h1 id="page-title" tabindex="-1" class="poster poster--l enter lost__title"><SplitText :text="ui.notFound.title" /></h1>
      <div class="enter-soft lost__body">
        <p class="lead">{{ ui.notFound.text }}</p>
        <p><RouterLink to="/" class="button">{{ ui.notFound.cta }} <IconArrow /></RouterLink></p>
      </div>
    </div>
  </section>
</template>

<style scoped>
.lost {
  position: relative;
  display: grid;
  align-items: end;
  min-height: 100svh;
  padding: calc(var(--nav-h) + var(--s-6)) var(--gutter) clamp(2.5rem, 9svh, 6rem);
  color: var(--fg);
  overflow: clip;
}
.lost__title { outline: none; max-width: 8ch; margin-inline-start: -0.04em; }
.lost__body { display: grid; gap: var(--s-5); margin-block-start: var(--s-6); }
.way { position: absolute; left: 0; width: 1px; height: 1px; }
.way--in { top: -4%; left: 49%; }
.way--down { top: 10%; left: 50.5%; }
.way--out { top: 60%; }
.way--away { top: 92%; }
.way--over { display: none; top: calc(100% + 2.5rem); }
.orbit { position: absolute; top: 17%; right: 8%; width: min(52svh, 32vw); aspect-ratio: 1; }
.orbit > span { position: absolute; inset: 0; }
/* the menu reaches past the middle here: the line comes in below it, from the left */
@media (min-width: 60rem) and (max-width: 83.99rem) {
  .way--in { top: max(var(--nav-h) * 1.1, 13svh); left: -4%; }
  .way--down { top: max(var(--nav-h) * 1.1, 13svh); left: 42%; }
}
@media (min-width: 64rem) and (max-height: 56rem), (min-width: 64rem) and (max-width: 68rem) { .way--over { display: block; } }
/* upright tablets: the ring is higher up, so the way out is too */
@media (min-width: 48rem) and (orientation: portrait) {
  .way--out { top: 38%; }
}
@media (max-width: 47.99rem) {
  /* the ring keeps its room in a low window */
  .lost { padding-block-start: max(var(--nav-h) + var(--s-6), 36svh); }
  .way--in { top: 12%; }
  .way--down { top: 14%; }
  .way--out { top: 41%; }
  .orbit { top: 17%; right: 10%; width: min(24svh, 50vw); }
}
@media (max-width: 47.99rem) and (max-height: 42rem) {
  .orbit { top: 15%; width: 18svh; }
  .way--out { top: 33%; }
}
</style>

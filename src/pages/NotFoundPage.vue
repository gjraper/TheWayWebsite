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
    <span class="way way--in" data-way="49" data-way-s="-6" aria-hidden="true" />
    <span class="way way--down" data-way="50.5" data-way-s="30" aria-hidden="true" />
    <span class="orbit" aria-hidden="true"><span v-for="at in orbit" :key="at" :data-way="`${at} own`" /></span>
    <span class="way way--out" data-way="106" data-way-s="108" aria-hidden="true" />
    <!-- It stays away until the reader scrolls on: no loose end waits on the first screen. -->
    <span class="way way--away" data-way="108" data-way-s="110" aria-hidden="true" />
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
.way--in { top: -4%; }
.way--down { top: 10%; }
.way--out { top: 60%; }
.way--away { top: 92%; }
.orbit { position: absolute; top: 17%; right: 8%; width: min(52svh, 32vw); aspect-ratio: 1; }
.orbit > span { position: absolute; inset: 0; }
/* upright tablets: the ring is higher up, so the way out is too */
@media (min-width: 768px) and (orientation: portrait) {
  .way--out { top: 38%; }
}
@media (max-width: 767px) {
  .way--in { top: 12%; }
  .way--down { top: 14%; }
  .way--out { top: 41%; }
  .orbit { top: 17%; right: 10%; width: min(24svh, 50vw); }
}
@media (max-width: 767px) and (max-height: 42rem) {
  .orbit { top: 15%; width: 18svh; }
  .way--out { top: 33%; }
}
</style>

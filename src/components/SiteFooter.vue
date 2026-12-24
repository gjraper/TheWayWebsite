<script setup lang="ts">
import { RouterLink } from 'vue-router'
import { chapters } from '@/content/chapters'
import { site } from '@/content/site'
import { ui } from '@/content/ui'
import ExternalLink from './ExternalLink.vue'
import MotionToggle from './MotionToggle.vue'
import ServiceTime from './ServiceTime.vue'
import TheLogo from './TheLogo.vue'

const year = __BUILD_YEAR__
</script>

<template>
  <footer class="site-footer ground ground--torn" data-tone="night">
    <!-- narrow screens: the line runs down beside the details first -->
    <span class="site-footer__side" data-way="93.5" data-way-s="97" aria-hidden="true" />
    <div class="wrap site-footer__top">
    <div class="site-footer__grid">
      <div class="site-footer__visit">
        <p class="heading heading--m">{{ site.service.timeLabel }}</p>
        <p class="site-footer__next"><ServiceTime /></p>
      </div>
      <address>
        <h2 class="ui">{{ ui.footer.visit }}</h2>
        <ExternalLink :href="site.address.mapsUrl">{{ site.address.street }}<br>{{ site.address.city }}, {{ site.address.region }} {{ site.address.postalCode }}</ExternalLink>
      </address>
      <div>
        <h2 class="ui">{{ ui.footer.online }}</h2>
        <ExternalLink :href="site.social.facebook">{{ site.service.online.platform }}</ExternalLink>
      </div>
      <nav :aria-label="ui.footer.chapters">
        <h2 class="ui">{{ ui.footer.chapters }}</h2>
        <ul>
          <li v-for="c in chapters" :key="c.id"><RouterLink :to="c.path">{{ c.id === 'home' ? ui.nav.welcome : c.title }}</RouterLink></li>
        </ul>
      </nav>
      <span class="site-footer__side site-footer__side--low" data-way="97" aria-hidden="true" />
      <span class="site-footer__side site-footer__side--end" data-way="88" data-way-s="0 own" aria-hidden="true" />
    </div>
    <!-- The end of the way: the line comes down as the stem of the T and writes the rest. -->
    <div class="site-footer__logo">
      <TheLogo :label="site.shortName" written="line" />
      <span data-way="24.5,-14 own" aria-hidden="true" /><span data-way="20.4,4 own" aria-hidden="true" /><span data-way="19.4,13 own pen" aria-hidden="true" />
    </div>
    </div>
    <div class="wrap site-footer__base ui">
      <p>© {{ year }} {{ site.copyrightHolder }}</p>
      <MotionToggle />
    </div>
  </footer>
</template>

<style scoped>
.site-footer { position: relative; padding-block: clamp(6rem, 17svh, 10rem) var(--s-6); }
.site-footer__top { display: grid; gap: var(--s-9) var(--s-7); align-items: end; }
.site-footer__logo { position: relative; width: min(100%, 92svh); }
.site-footer__logo > span { position: absolute; inset: 0; }
.site-footer__side { position: absolute; top: clamp(6rem, 17svh, 10rem); width: 1px; height: 1px; }
.site-footer__side--end { top: calc(100% + var(--s-3)); }
/* phones: down the edge, then in one sweep round the last word ("Sister Churches", in the second of two columns) to the logo */
.site-footer__side--low { top: calc(100% - 9rem); }
.site-footer__side--end { left: min(max(94%, 50% + var(--s-6) / 2 + 8rem), 94.8vw - var(--gutter)); } /* (nearer the edge the line would come straight down) */
@media (min-width: 48rem) { .site-footer__side--low { display: none; } }
.site-footer__grid { position: relative; z-index: 2; display: grid; gap: var(--s-6) var(--s-7); }
.site-footer__next { margin-block-start: var(--s-3); color: var(--fg-soft); }
.site-footer__next :deep(.service-time__label) { display: block; }
address { font-style: normal; }
h2 { margin-block-end: var(--s-2); color: var(--fg-soft); font-size: var(--t-ui-s); }
ul { list-style: none; padding: 0; columns: 2; column-gap: var(--s-6); }
li { break-inside: avoid; }
@media (max-width: 22rem) { ul { column-gap: var(--s-4); } }
li a, address a, .site-footer__grid > div a { display: inline-block; padding-block: 0.55rem; text-decoration-color: transparent; }
li a:hover, address a:hover, .site-footer__grid > div a:hover { text-decoration-color: currentColor; }
.site-footer__base { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: var(--s-3); margin-block-start: var(--s-7); color: var(--fg-soft); }
@media (min-width: 40rem) {
  .site-footer__next :deep(.service-time__label) { display: inline; }
  .site-footer__grid { grid-template-columns: 1fr 1fr; }
  .site-footer__visit, nav { grid-column: 1 / -1; }
}
@media (min-width: 64rem) {
  .site-footer__top { grid-template-columns: minmax(0, 1.45fr) minmax(0, 1fr); }
  .site-footer__logo { order: -1; }
  .site-footer__side { display: none; }
}
</style>

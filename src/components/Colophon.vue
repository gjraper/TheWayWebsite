<script setup lang="ts">
import { RouterLink } from 'vue-router'
import { chapters } from '@/content/chapters'
import { site } from '@/content/site'
import ExternalLink from './ExternalLink.vue'
import IconFacebook from './icons/IconFacebook.vue'

// Baked in at build time (vite.config.ts) so server and browser always agree.
const year = __BUILD_YEAR__
</script>

<template>
  <footer class="colophon">
    <div class="colophon__grid">
      <section>
        <h2 class="label">Our Location</h2>
        <address>
          <ExternalLink :href="site.address.mapsUrl">
            {{ site.address.street }}<br />{{ site.address.city }}, {{ site.address.region }} {{ site.address.postalCode }}
          </ExternalLink>
        </address>
      </section>
      <nav aria-label="Contents">
        <h2 class="label">Contents</h2>
        <ul>
          <li v-for="c in chapters" :key="c.id">
            <RouterLink :to="c.path">{{ c.title === site.shortName ? 'Home' : c.title }}</RouterLink>
          </li>
        </ul>
      </nav>
      <section>
        <h2 class="label">Find Us On</h2>
        <ExternalLink :href="site.social.facebook" class="colophon__social">
          <IconFacebook /> Facebook
        </ExternalLink>
      </section>
    </div>
    <p class="colophon__imprint">
      <span aria-hidden="true">❧</span> &copy; {{ year }} {{ site.copyrightHolder }}. All rights reserved.
    </p>
  </footer>
</template>

<style scoped>
.colophon {
  margin-block-start: var(--space-xl);
  padding-block-start: var(--space-l);
  border-top: 1px solid var(--rule-strong);
  box-shadow: 0 -3px 0 -2px var(--rule);
  font-size: var(--step--1);
  color: var(--ink-soft);
}
.colophon__grid {
  display: grid;
  gap: var(--space-l);
  grid-template-columns: repeat(auto-fit, minmax(11rem, 1fr));
}
.colophon .label { margin-block-end: var(--space-2xs); }
.colophon address { font-style: normal; }
.colophon ul { list-style: none; padding: 0; display: grid; gap: 0.2rem; }
.colophon a { text-decoration: none; }
.colophon a:hover { text-decoration: underline; }
.colophon__social { display: inline-flex; align-items: center; gap: 0.45em; }
.colophon__social :deep(svg) { color: var(--rubric); font-size: 1.15em; }
.colophon__imprint {
  margin-block-start: var(--space-l);
  text-align: center;
  font-style: italic;
  color: var(--ink-muted);
  font-size: var(--step--2);
}
</style>

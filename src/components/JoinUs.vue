<script setup lang="ts">
import { RouterLink } from 'vue-router'
import ExternalLink from './ExternalLink.vue'
import IconPin from './icons/IconPin.vue'
import { joinUs } from '@/content/pages/home'
import { site } from '@/content/site'
</script>

<template>
  <section class="join-us" aria-labelledby="join-us-heading">
    <span class="fleuron" data-motion="still" aria-hidden="true">✠</span>
    <h2 id="join-us-heading" class="join-us__heading">{{ joinUs.heading }}</h2>
    <p class="join-us__text">{{ joinUs.text }}</p>
    <ExternalLink :href="site.address.mapsUrl" class="button">
      <IconPin /> {{ joinUs.cta }}
    </ExternalLink>
    <RouterLink :to="joinUs.visitLink.to" class="text-link join-us__visit">{{ joinUs.visitLink.label }}</RouterLink>
  </section>
</template>

<style scoped>
.join-us {
  margin-block: var(--space-2xl) var(--space-l);
  text-align: center;
  display: grid;
  justify-items: center;
  gap: var(--space-s);
}
.join-us .fleuron { margin: 0 0 var(--space-2xs); color: var(--rubric); }
.join-us__heading {
  font-family: var(--font-display);
  font-weight: 600;
  font-size: var(--step-4);
  line-height: 1.05;
}
.join-us__text {
  max-width: 46ch;
  color: var(--ink-soft);
  font-style: italic;
  margin-block-end: var(--space-xs);
}
.join-us__visit { margin-block-start: var(--space-2xs); }
</style>

<script setup lang="ts">
import { RouterLink } from 'vue-router'
import { site } from '@/content/site'

defineProps<{ title: string; numeral?: string }>()
</script>

<template>
  <header class="running-head">
    <RouterLink to="/" class="running-head__home">{{ site.shortName }}</RouterLink>
    <span class="running-head__title" aria-hidden="true">{{ title }}</span>
    <span class="running-head__folio" aria-hidden="true">{{ numeral ?? '' }}</span>
  </header>
</template>

<style scoped>
.running-head {
  display: grid;
  grid-template-columns: 1fr auto 1fr;
  align-items: baseline;
  gap: var(--space-s);
  padding-block-end: var(--space-xs);
  border-bottom: 1px solid var(--rule-strong);
  box-shadow: 0 3px 0 -2px var(--rule);
  font-family: var(--font-ui);
  font-size: var(--step--2);
  letter-spacing: 0.18em;
  text-transform: uppercase;
  color: var(--ink-muted);
}
.running-head__home {
  text-decoration: none;
  color: var(--ink-soft);
  font-weight: 600;
  justify-self: start;
}
.running-head__title { font-style: normal; }
.running-head__folio {
  justify-self: end;
  font-family: var(--font-display);
  font-size: var(--step-0);
  letter-spacing: 0.05em;
  color: var(--rubric);
}
/* Leave room on the right for the ribbon bookmark */
@media (max-width: 640px) {
  .running-head { grid-template-columns: auto 1fr; padding-inline-end: 3.25rem; }
  .running-head__title { justify-self: end; }
  .running-head__folio { display: none; }
}
</style>

<script setup lang="ts">
defineProps<{ numeral: string; title: string; epigraph?: string }>()
</script>

<template>
  <div class="chapter-opening">
    <p class="chapter-opening__numeral" aria-hidden="true">{{ numeral }}</p>
    <h1 id="page-title" tabindex="-1" class="chapter-opening__title">
      <span class="visually-hidden">Chapter {{ numeral }}: </span>{{ title }}
    </h1>
    <p v-if="epigraph" class="chapter-opening__epigraph">{{ epigraph }}</p>
    <span class="fleuron" aria-hidden="true">❦</span>
  </div>
</template>

<style scoped>
.chapter-opening {
  text-align: center;
  padding-block: var(--space-xl) 0;
}
.chapter-opening__numeral {
  font-family: var(--font-display);
  font-weight: 500;
  font-size: var(--step-6);
  line-height: 0.9;
  color: var(--rubric);
  letter-spacing: 0.04em;
}
.chapter-opening__title {
  margin-block-start: var(--space-s);
  font-family: var(--font-display);
  font-weight: 600;
  font-size: var(--step-5);
  line-height: 1;
  letter-spacing: -0.01em;
  text-wrap: balance;
  outline: none;
}
.chapter-opening__epigraph {
  margin: var(--space-m) auto 0;
  max-width: 34ch;
  font-style: italic;
  font-size: var(--step-1);
  color: var(--ink-soft);
  text-wrap: balance;
}
.chapter-opening .fleuron { margin-block: var(--space-l) var(--space-m); }
</style>

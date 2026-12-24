<script setup lang="ts">
defineProps<{ n?: number; dropCap?: boolean }>()
</script>

<template>
  <p class="verse" :class="{ 'verse--drop': dropCap }">
    <sup v-if="n !== undefined && !dropCap" class="verse__n" aria-hidden="true">{{ n }}</sup><slot />
  </p>
</template>

<style scoped>
.verse {
  hyphens: auto;
  text-wrap: pretty;
}
.verse + .verse { margin-block-start: var(--space-s); }
.verse__n {
  font-family: var(--font-ui);
  font-size: 0.55em;
  font-weight: 600;
  color: var(--rubric);
  margin-inline-end: 0.3em;
  vertical-align: 0.65em;
  line-height: 0;
  font-variant-numeric: lining-nums;
}
.verse--drop::first-letter {
  float: left;
  font-family: var(--font-display);
  font-weight: 600;
  font-size: 4.1em;
  line-height: 0.82;
  padding: 0.06em 0.1em 0 0;
  margin-block-start: 0.04em;
  color: var(--rubric);
}
</style>

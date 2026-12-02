<script setup lang="ts">
defineProps<{ label?: string; title: string }>()
</script>

<template>
  <div class="cross-ref">
    <p v-if="label" class="label cross-ref__label">{{ label }}</p>
    <h3 class="cross-ref__title">{{ title }}</h3>
    <div class="cross-ref__body"><slot /></div>
  </div>
</template>

<style scoped>
.cross-ref {
  position: relative;
  padding: var(--space-m) var(--space-m) var(--space-m) var(--space-l);
  background:
    linear-gradient(90deg, color-mix(in oklab, var(--paper-shade) 70%, transparent), transparent 70%),
    var(--paper-bright);
  border: 1px solid var(--rule);
}
.cross-ref::before {
  content: '';
  position: absolute;
  inset-block: var(--space-s);
  inset-inline-start: var(--space-s);
  width: 2px;
  background: var(--gilt);
}
.cross-ref__label { margin-block-end: var(--space-3xs); }
.cross-ref__title {
  font-family: var(--font-display);
  font-weight: 600;
  font-size: var(--step-2);
  line-height: 1.15;
  margin-block-end: var(--space-2xs);
}
.cross-ref__body { display: grid; gap: var(--space-xs); color: var(--ink-soft); }
.cross-ref__body :deep(a) {
  display: inline-flex;
  align-items: center;
  gap: 0.45em;
  color: var(--ink);
}
.cross-ref__body :deep(a:hover) { color: var(--rubric); }
.cross-ref__body :deep(svg) { color: var(--rubric); flex: none; }
</style>

<script setup lang="ts">
defineProps<{ dir?: 'left' | 'right' }>()
</script>

<template>
  <svg viewBox="0 0 24 24" width="1em" height="1em" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" :style="dir === 'left' ? 'transform: scaleX(-1)' : undefined">
    <path d="M4 12h15M13 6l6 6-6 6" />
  </svg>
</template>

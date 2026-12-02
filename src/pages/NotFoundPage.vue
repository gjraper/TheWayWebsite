<script setup lang="ts">
import { RouterLink } from 'vue-router'
import { usePageMeta } from '@/composables/usePageMeta'
import ChapterOpening from '@/components/ChapterOpening.vue'

usePageMeta({
  title: 'Page not found',
  path: '/404',
  description: 'This page could not be found.',
  noindex: true,
})
</script>

<template>
  <div class="not-found">
    <ChapterOpening numeral="—" title="A Blank Page" epigraph="This page hasn’t been written yet — or it has been moved." />
    <p class="not-found__actions">
      <RouterLink to="/" class="button">Return to the beginning</RouterLink>
    </p>
  </div>
</template>

<style scoped>
.not-found__actions { text-align: center; margin-block: var(--space-l) var(--space-2xl); }
</style>

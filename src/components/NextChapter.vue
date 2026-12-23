<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import { neighbours, chapters } from '@/content/chapters'
import { ui } from '@/content/ui'
import SplitText from './SplitText.vue'

/**
 * The line leads here: a full-width door to the next chapter (the last one leads home).
 * `ground` = right after a morning sky: solid night with a torn edge, so the sky behind the page
 * need not fall from nine o'clock to the dark while the morning is still being read.
 */
defineProps<{ ground?: boolean }>()
const route = useRoute()
const next = computed(() => neighbours(route.path).next ?? chapters[0]!)
</script>

<template>
  <RouterLink :to="next.path" class="next-chapter" :class="ground && 'next-chapter--ground ground ground--torn'" :data-sky="ground ? undefined : '0.16,0.3'" data-tone="night">
    <span class="next-chapter__way" data-way="93,0" data-way-s="96,0" aria-hidden="true" />
    <span class="next-chapter__in over">
      <span class="ui next-chapter__label">{{ ui.next }}</span>
      <SplitText class="poster poster--l next-chapter__title" data-reveal="words" :text="next.id === 'home' ? ui.nav.welcome : next.title" />
    </span>
    <span class="next-chapter__way next-chapter__way--mid" data-way="94" data-way-s="96" aria-hidden="true" />
    <span class="next-chapter__way next-chapter__way--end" data-way="50" data-way-s="54" aria-hidden="true" />
  </RouterLink>
</template>

<style scoped>
.next-chapter {
  position: relative;
  display: grid;
  align-items: center;
  min-height: 92svh;
  padding: var(--s-9) var(--gutter);
  color: var(--fg);
  text-decoration: none;
  overflow-x: clip;
}
.next-chapter--ground { background: linear-gradient(var(--night) 45%, var(--night-2)); }
.next-chapter__label { display: block; margin-block-end: var(--s-4); font-size: var(--t-l); color: var(--accent); }
.next-chapter__title { display: block; transition: transform var(--dur-3) var(--ease-out); }
.next-chapter:hover .next-chapter__title { transform: translateX(1.5vw); }
.next-chapter__way { position: absolute; top: 0; left: 0; width: 1px; height: 1px; }
.next-chapter__way--mid { top: 62%; }
.next-chapter__way--end { top: 86%; }
</style>

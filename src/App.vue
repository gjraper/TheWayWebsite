<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { RouterView, useRoute } from 'vue-router'
import { chapterIndex, chapters } from '@/content/chapters'
import { ui } from '@/content/ui'
import { turningTo } from '@/composables/usePageTurn'
import { useChapterKeys } from '@/composables/useChapterKeys'
import { followSystem } from '@/composables/motionPref'
import SiteNav from '@/components/SiteNav.vue'
import SiteFooter from '@/components/SiteFooter.vue'

const route = useRoute()
const chapter = computed(() => chapters[chapterIndex(route.path)])
/** Title shown on the paint while the page changes underneath. */
const turning = computed(() => chapters[chapterIndex(turningTo.value || '?')])

// <RouterView> has a key per address: from one blog post to the next is a new page like any other.
const main = ref<HTMLElement | null>(null)
useChapterKeys(main)
onMounted(followSystem)
</script>

<template>
  <a href="#page-title" class="skip-link">{{ ui.skip }}</a>
  <canvas class="sky" aria-hidden="true" />
  <canvas class="land" aria-hidden="true" />
  <SiteNav />
  <!-- The line runs through all of this, from the first word to the logo at the foot. -->
  <div id="way" class="way-host">
    <main id="main" ref="main" :data-chapter="chapter?.id ?? 'none'">
      <RouterView :key="route.path" />
    </main>
    <SiteFooter />
  </div>
  <canvas class="wipe" aria-hidden="true" />
  <Transition name="turn-title">
    <p v-if="turning" :key="turning.id" class="turn-title poster" aria-hidden="true">
      {{ turning.id === 'home' ? ui.nav.welcome : turning.title }}
    </p>
  </Transition>
</template>

<style>
/* Neither #way nor main is positioned (the body is, base.css): a positioned box round the whole page over the sky is one
   more picture of the whole page for Safari to keep. */
.turn-title {
  position: fixed;
  inset: 0;
  z-index: 61;
  display: grid;
  place-content: center;
  padding: var(--gutter);
  text-align: center;
  color: var(--light);
  pointer-events: none;
}
.turn-title-enter-active { transition: opacity 0.28s 0.2s linear, transform 0.7s 0.18s var(--ease-out); }
.turn-title-leave-active { transition: opacity 0.18s linear, transform 0.4s var(--ease-out); }
.turn-title-enter-from { opacity: 0; transform: translateX(-2.5rem); }
.turn-title-leave-to { opacity: 0; transform: translateX(3rem); }
</style>

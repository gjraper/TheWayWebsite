<script setup lang="ts">
import { computed, ref } from 'vue'
import { RouterView, useRoute } from 'vue-router'
import { chapterIndex, chapters } from '@/content/chapters'
import { hasNavigated } from '@/composables/usePageTurn'
import { useBookNavigation } from '@/composables/useBookNavigation'
import RunningHead from '@/components/RunningHead.vue'
import RibbonNav from '@/components/RibbonNav.vue'
import TurnCorners from '@/components/TurnCorners.vue'
import Colophon from '@/components/Colophon.vue'
import BookCover from '@/components/BookCover.vue'

const route = useRoute()
const chapter = computed(() => chapters[chapterIndex(route.path)])
const isHome = computed(() => route.path === '/')

const sheet = ref<HTMLElement | null>(null)
useBookNavigation(sheet)
</script>

<template>
  <a href="#page-title" class="skip-link">Skip to content</a>
  <BookCover v-if="isHome && !hasNavigated" />
  <RibbonNav />

  <div class="desk">
    <div ref="sheet" class="sheet" :data-chapter="chapter?.id ?? 'none'">
      <RunningHead :title="chapter?.runningTitle ?? 'A Blank Page'" :numeral="chapter?.numeral" />
      <main id="main" class="sheet__body">
        <RouterView />
      </main>
      <TurnCorners />
      <Colophon />
    </div>
  </div>
</template>

<style>
.desk {
  min-height: 100dvh;
  padding-block: clamp(0rem, 3vw, 2.5rem);
  padding-inline: clamp(0rem, 3vw, 2rem);
}

.sheet {
  position: relative;
  max-width: var(--sheet-max);
  margin-inline: auto;
  padding: var(--page-pad-block) var(--page-pad-inline) var(--space-l);
  background:
    /* gutter shadow along the spine (left) */
    linear-gradient(90deg, rgb(60 35 10 / 0.16), rgb(60 35 10 / 0.04) 2.5%, transparent 6%),
    /* soft vignette like aged paper */
    radial-gradient(130% 90% at 50% 40%, transparent 60%, rgb(120 85 30 / 0.12) 100%),
    var(--grain),
    var(--paper);
  background-size: auto, auto, 160px 160px, auto;
  border-radius: var(--radius-sheet);
  box-shadow: var(--shadow-sheet);
}
/* Gilt fore-edge on the right */
.sheet::after {
  content: '';
  position: absolute;
  inset-block: 6px;
  right: -1px;
  width: 2px;
  background: linear-gradient(180deg, var(--gilt-light), var(--gilt) 40%, var(--gilt-light) 70%, var(--gilt));
  opacity: 0.75;
  border-radius: 2px;
}

.sheet__body { padding-block-start: var(--space-s); }

@media (max-width: 640px) {
  .desk { padding: 0; }
  /* keep body text clear of the ribbon bookmark */
  .sheet__body { padding-inline-end: 0.25rem; }
  .sheet { border-radius: 0; box-shadow: none; min-height: 100dvh; }
  .sheet::after { display: none; }
}
</style>

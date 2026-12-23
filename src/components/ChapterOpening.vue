<script setup lang="ts">
import SplitText from './SplitText.vue'

/**
 * The top of every chapter: its title across the sky at its own hour of the morning, and the
 * line entering the page. `sky` = the part of the morning this chapter begins in ("from,to").
 */
withDefaults(defineProps<{ title: string; epigraph?: string; sky?: string; tall?: boolean }>(), { sky: '0.2,0.4', tall: false })
</script>

<template>
  <header class="opening" :class="{ 'opening--tall': tall }" :data-sky="sky" data-tone="night">
    <!-- Over the title, then down the open side of the sky. -->
    <span class="opening__way" data-way="-4" aria-hidden="true" />
    <span class="opening__way opening__way--over" data-way="56" data-way-s="62" aria-hidden="true" />
    <span class="opening__way opening__way--side" data-way="91" data-way-s="97" aria-hidden="true" />
    <div class="opening__in over">
      <h1 id="page-title" tabindex="-1" class="poster poster--l enter opening__title"><SplitText :text="title" /></h1>
      <p v-if="epigraph" class="lead opening__epigraph enter-soft">{{ epigraph }}</p>
      <slot />
    </div>
    <span class="opening__way opening__way--out" data-way="80" data-way-s="97" aria-hidden="true" />
  </header>
</template>

<style scoped>
.opening {
  position: relative;
  display: grid;
  align-items: end;
  min-height: 82svh;
  padding: calc(var(--nav-h) + var(--s-7)) var(--gutter) clamp(6rem, 17svh, 12rem);
  color: var(--fg);
}
.opening--tall { min-height: 100svh; }
.opening__title { outline: none; max-width: 12ch; margin-inline-start: -0.04em; }
.opening__epigraph { max-width: 26em; text-wrap: balance; margin-block-start: var(--s-5); }
.opening__way { position: absolute; left: 0; top: 24%; width: 1px; height: 1px; }
.opening__way--over { top: 19%; }
.opening__way--side { top: 50%; }
.opening__way--out { top: 94%; }
</style>

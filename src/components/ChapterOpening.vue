<script setup lang="ts">
import SplitText from './SplitText.vue'

/**
 * The top of every chapter: its title across the sky at its own hour of the morning, and the
 * line entering the page. `sky` = the part of the morning this chapter begins in ("from,to"). `land`: on a phone the sky
 * reaches on past the horizon, so that the city stands whole under the words, above the torn edge of what follows.
 */
withDefaults(defineProps<{ title: string; epigraph?: string; sky?: string; tall?: boolean; land?: boolean }>(), { sky: '0.2,0.4', tall: false, land: false })
</script>

<template>
  <header class="opening" :class="{ 'opening--tall': tall, 'opening--land': land }" :data-sky="sky" data-tone="night">
    <!-- Over the title, then down the open side of the sky. -->
    <span class="opening__way" data-way="-4" aria-hidden="true" />
    <span class="opening__way opening__way--over" data-way="56" data-way-s="62" aria-hidden="true" />
    <span class="opening__way opening__way--far" data-way="80" data-way-s="84" aria-hidden="true" />
    <span class="opening__way opening__way--side" data-way="91" data-way-s="98.2" aria-hidden="true" />
    <div class="opening__in over">
      <h1 id="page-title" tabindex="-1" class="poster poster--l enter opening__title"><SplitText :text="title" /></h1>
      <p v-if="epigraph" class="lead opening__epigraph enter-soft">{{ epigraph }}</p>
      <slot />
    </div>
    <span class="opening__way opening__way--out" data-way="0 own" data-way-s="98.2" aria-hidden="true" />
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
/* (--own: how high it is without the piece of land below) */
.opening { --land: 0px; --own: (100% - var(--land)); }
.opening__way { position: absolute; left: 0; top: calc(var(--own) * 0.24); width: 1px; height: 1px; }
.opening__way--over { top: calc(var(--own) * 0.19); }
.opening__way--side { top: calc(var(--own) * 0.5); }
@media (max-width: 75rem) { .opening__way--side { top: max(var(--own) * 0.5, var(--own) - 28rem); } } /* beside the title on a tall tablet, too */
.opening__way--out { top: calc(var(--own) * 0.94); left: 80%; }
.opening__way--far { display: none; }
/* phones: from under the words the line is free to cross */
@media (max-width: 47.99rem) {
  .opening__way--out { top: calc(var(--own) - clamp(6rem, 17svh, 12rem) + 1rem); }
  .opening--land { --land: max(0px, var(--sky) * var(--horizon) + 4.5rem - 82svh); min-height: calc(82svh + var(--land)); padding-block-end: calc(clamp(6rem, 17svh, 12rem) + var(--land)); }
}
/* (not on one held sideways) */
@media (max-width: 47.99rem) and (max-height: 30rem) { .opening--land { --land: 0px; } }
/* A low window: the title stands right under the bar. The line passes between them, and turns down only beyond the last letter. */
@media (max-height: 38rem) {
  .opening__way { top: calc(var(--nav-h) + 1.4rem); }
  .opening__way--over { top: calc(var(--nav-h) + 0.7rem); }
  .opening__way--far { display: block; top: calc(var(--nav-h) + 0.7rem); }
  .opening__way--side { top: calc(var(--nav-h) + var(--s-7)); }
  .opening__way--out { top: calc(var(--own) * 0.94); }
}
/* … and in a narrow one the last line of the title reaches almost as far */
@media (min-width: 48rem) and (max-width: 59.99rem) and (max-height: 38rem) { .opening__way--side { top: calc(var(--nav-h) + var(--s-7) + 3.5rem); } .opening__way--out { left: 86%; } }
</style>

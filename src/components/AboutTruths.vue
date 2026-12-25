<script setup lang="ts">
import SplitText from './SplitText.vue'

/**
 * The five truths, one to a screen. The list is pinned while the morning moves on behind it: each
 * truth comes up word by word and the one before leaves upward. The line runs down the margin and
 * ties one loop for every truth, so the loops are the count.
 *
 * Scrolling only decides WHICH truth is up (--p counts them); the words then move in their own time,
 * so nobody ever stops on half a sentence. The scene exists only while the light is running
 * (.has-sky) with full motion on a screen tall enough; otherwise, and in print, this is a plain list.
 */
defineProps<{ intro: string; label: string; truths: readonly string[] }>()

/** Short truths are said louder. */
const voice = (t: string) => (t.length < 20 ? 'truth--loud' : t.length < 50 ? 'truth--clear' : 'truth--long')
</script>

<template>
  <section class="truths" data-sky="0.3,0.45" data-tone="night">
    <span class="truths__way truths__way--over" data-way="0 own" aria-hidden="true" />
    <span class="truths__way truths__way--edge" data-way="97" aria-hidden="true" />
    <span class="truths__veil" aria-hidden="true" />
    <div class="wrap truths__intro">
      <p class="heading truths__lead" data-reveal="words"><SplitText :text="intro" /></p>
      <span class="truths__way truths__way--beside" data-way="12" data-way-s="97" aria-hidden="true" />
    </div>
    <div class="truths__run" :style="{ '--n': truths.length }" :data-scrub="`0.3,1,${truths.length}`">
      <span class="truths__way truths__way--in" data-way="87" data-way-s="97" aria-hidden="true" />
      <span
        v-for="(_, i) in truths" :key="i" class="truths__way truths__way--loop" :style="{ '--at': i }"
        data-way="90.4 loop" data-way-s="87.6 loop" aria-hidden="true"
      />
      <span class="truths__way truths__way--out" data-way="94" data-way-s="95.2" aria-hidden="true" />
      <!-- what sticks to the screen passes every place in the scene: the line keeps to the right of it all the way -->
      <span class="truths__keep" data-keep aria-hidden="true" />
      <span class="truths__bank" aria-hidden="true" />
      <div class="truths__stage" data-keep="off">
        <ol class="wrap truths__list" :aria-label="label">
          <li v-for="(t, i) in truths" :key="i" class="truth poster" :class="voice(t)" :style="{ '--at': i }">
            <SplitText :text="t" />
          </li>
        </ol>
      </div>
    </div>
  </section>
</template>

<style scoped>
.truths { position: relative; color: var(--fg); --veil: color-mix(in oklab, var(--night) 66%, transparent); background: linear-gradient(transparent 5rem, var(--veil) 11rem); }
.truths__intro { margin-block: 0 var(--s-8); padding-block-start: clamp(8rem, 24svh, 15rem); }
.truths__lead { max-width: 12em; }
.truths__run { position: relative; padding-block-end: var(--s-9); }
.truths__way { position: absolute; left: 0; width: 1px; height: 1px; }
.truths__way--beside { bottom: 0; }
.truths__way--in { top: 0; }
.truths__way--over { left: 26%; top: clamp(2.5rem, 9svh, 5.5rem); }
@media (min-aspect-ratio: 7/10) { .truths__way--over { left: 42%; } }
.truths__way--edge { top: calc(clamp(8rem, 24svh, 15rem) - 1rem); }
@media (min-width: 48rem) { .truths__way--over, .truths__way--edge { display: none; } }
.truths__way--out { bottom: 2rem; }
.truths__way--loop { top: calc((var(--at) + 0.35) / var(--n) * 100%); }
.truths__keep { display: none; position: absolute; inset: 0 14% 45svh 0; }
.truths__list { display: grid; gap: var(--s-8); list-style: none; padding: 0; }
.truth { max-width: 92%; }
.truth--loud { font-size: var(--x-l); line-height: 0.88; letter-spacing: -0.045em; }

@media screen and (min-height: 30rem) {
  .has-sky[data-motion='full'] .truths { --slot: 78svh; margin-block-end: -26svh; background: none; } /* daylight rises under the last truth */
  .has-sky[data-motion='full'] .truths__intro { margin-block-end: 44svh; }
  /* …and one behind the sentence that leads to them. */
  .has-sky[data-motion='full'] .truths__veil {
    position: absolute;
    inset: 0 0 auto;
    height: calc(clamp(8rem, 24svh, 15rem) + 5 * var(--h-l) + 4rem);
    background: linear-gradient(transparent 3rem, var(--veil) 42%, var(--veil) 82%, transparent);
    will-change: opacity; /* a small picture of its own, instead of one of the whole section */
  }
  .has-sky[data-motion='full'] .truths__run { height: calc(100svh + var(--n) * var(--slot)); padding: 0; }
  .has-sky[data-motion='full'] .truths__way--loop { top: calc(var(--at) * (var(--slot) + 30svh / var(--n)) + 46svh); }
  .has-sky[data-motion='full'] .truths__way--out { bottom: 30svh; }
  .has-sky[data-motion='full'] .truths__keep { display: block; }
  /* (What sticks only carries its picture, here and below: Safari paints whatever sticks itself anew in every frame.) */
  .has-sky[data-motion='full'] .truths__stage { position: sticky; top: 0; z-index: 2; height: 100svh; overflow: hidden auto; } /* (a truth taller than the screen, with a reader's own wide spacing, can be scrolled) */
  /* A bank of night behind the words, so they read against the sunrise; clear at the horizon, and under the line. */
  .has-sky[data-motion='full'] .truths__bank {
    display: block;
    position: sticky;
    top: 0;
    height: 100svh;
    margin-block-end: -100svh;
    visibility: hidden;
  }
  .has-sky[data-motion='full'] .truths__bank::before {
    --bank: color-mix(in oklab, var(--night) 42%, transparent);
    content: '';
    position: absolute;
    inset: 0;
    background: linear-gradient(transparent, var(--bank) 24%, var(--bank) 52%, transparent 78%);
    visibility: visible;
    will-change: opacity;
  }
  .has-sky[data-motion='full'] .truths__list { height: 100svh; padding-block-start: calc(var(--nav-h) + 2.5svh); align-items: start; will-change: opacity; }
  .has-sky[data-motion='full'] .truth {
    /* 1 from this truth's place in the scroll until the next one's (the last one stays) */
    --in: clamp(0, var(--p) - var(--at), 1);
    --out: clamp(0, var(--p) - var(--at) - 1, 1);
    grid-area: 1 / 1;
  }
  .has-sky[data-motion='full'] .truth--loud { font-size: min(var(--x-xl), 27svh, 19vw); }
  .has-sky[data-motion='full'] .truth--long { font-size: min(var(--x-m), 12svh); }
  .has-sky[data-motion='full'] .truth--clear { font-size: min(var(--x-l), 15svh); }
  .has-sky[data-motion='full'] .truth :deep(.w > span) {
    --up: calc(var(--in) - var(--out));
    transform: translateY(calc((1 - var(--in) - var(--out)) * 170%)) rotate(calc((1 - var(--in)) * 5deg));
    transform-origin: 0 100%;
    transition: transform calc(620ms + var(--up) * 480ms) calc(var(--i) * 18ms + var(--up) * (190ms + var(--i) * 34ms)) var(--ease-out);
  }
}
/* phones: the words leave the loops their room, however they break */
@media (max-width: 47.99rem) {
  .truth, .has-sky[data-motion='full'] .truth--long { max-width: 67.5vw; font-size: min(var(--x-m), 12svh, 12.2vw); }
  .truth--loud, .has-sky[data-motion='full'] .truth--loud { font-size: min(var(--x-l), 27svh, 17.5vw); }
  .has-sky[data-motion='full'] .truth--clear { font-size: min(var(--x-l), 15svh, 12.8vw); }
}
@media (min-width: 48rem) {
  .truths__lead { margin-inline-start: 28%; }
  .truth { max-width: 82%; }
}
@media (min-width: 60rem) { .truths__lead { margin-inline-start: 33.333%; } }
/* On a very wide screen the line hangs lower as it crosses: as a plain list, the truths make room for it. */
@media (min-width: 125rem) {
  :root:not(.has-sky[data-motion='full']) .truths__intro { margin-block-end: calc(var(--s-8) + 3rem); }
  :root:not(.has-sky[data-motion='full']) .truths__way--in { top: -3rem; }
}
@media print { .truths { background: var(--morning); color: var(--ink); } }
</style>

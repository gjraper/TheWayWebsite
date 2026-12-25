<script setup lang="ts">
import { chapters } from '@/content/chapters'
import { about } from '@/content/pages/about'
import { usePageMeta } from '@/composables/usePageMeta'
import AboutTruths from '@/components/AboutTruths.vue'
import ChapterOpening from '@/components/ChapterOpening.vue'
import JoinUs from '@/components/JoinUs.vue'
import NextChapter from '@/components/NextChapter.vue'
import ResponsiveImage from '@/components/ResponsiveImage.vue'
import SplitText from '@/components/SplitText.vue'

const chapter = chapters.find(c => c.id === 'about')!
usePageMeta(chapter, about.plate)
</script>

<template>
  <ChapterOpening :title="chapter.title" :epigraph="chapter.epigraph" sky="0.22,0.3" land />

  <!-- Our own ground: daylight breaks into the dawn with a brushed edge. -->
  <section id="beliefs" class="beliefs ground ground--torn ground--torn-end" data-tone="morning" aria-labelledby="beliefs-heading">
    <figure class="lawn" data-scrub="1,0">
      <div data-reveal="sweep">
        <div class="lawn__frame"><ResponsiveImage :name="about.plate.image" :alt="about.plate.alt" sizes="(max-width: 48rem) 170vw, 100vw" /></div>
      </div>
      <figcaption class="wrap ui soft"><span class="lawn__caption">{{ about.plate.caption }}</span></figcaption>
    </figure>
    <span class="way way--under" data-way="24" data-way-s="60" aria-hidden="true" />
    <span class="way way--out" data-way="13" data-way-s="97" aria-hidden="true" />
    <div class="wrap beliefs__in">
      <SplitText as="h2" id="beliefs-heading" class="poster beliefs__heading" data-reveal="words" :text="about.beliefs.heading" />
      <p v-for="(v, i) in about.beliefs.verses" :key="i" class="heading heading--m beliefs__text" data-reveal="rise">{{ v }}</p>
    </div>
    <span class="way way--swing" data-way="14" data-way-s="97" aria-hidden="true" />
  </section>

  <AboutTruths :intro="about.beliefs.truthsIntro" :label="about.beliefs.truthsLabel" :truths="about.beliefs.truths" />

  <section class="closing ground ground--torn" data-tone="morning">
    <span class="way way--rise" data-way="94" data-way-s="97" aria-hidden="true" />
    <div class="wrap"><p class="heading heading--m closing__text" data-reveal="rise">{{ about.beliefs.closing }}</p></div>
    <span class="way way--closing" data-way="92" data-way-s="97" aria-hidden="true" />
    <!-- After what the church believes, before its story: the cross. -->
    <span class="way way--cross" data-way="80 cross:0.85" data-way-s="70 cross" aria-hidden="true" />
  </section>

  <section id="story" class="story ground ground--torn-end" data-tone="morning" aria-labelledby="story-heading">
    <div class="wrap">
      <div class="story__open">
        <SplitText as="h2" id="story-heading" class="poster" data-reveal="words" :text="about.story.heading" />
        <p class="lead story__opening" data-reveal="rise">{{ about.story.opening }}</p>
        <span class="way way--story" data-way="13" data-way-s="2.4" aria-hidden="true" />
        <span class="way way--turn" data-way="15" data-way-s="2.4" aria-hidden="true" />
      </div>
      <blockquote class="poster red-letter story__quote" data-reveal="words"><SplitText as="p" :text="about.story.quote" /><span class="way way--quote" data-way="92" data-way-s="97" aria-hidden="true" /><span class="way way--after" data-way="94" data-way-s="97" aria-hidden="true" /></blockquote>
      <div class="story__pastor">
        <SplitText as="h3" class="heading heading--m" data-reveal="words" :text="about.story.pastorHeading" />
        <div class="lead story__bio" data-reveal="rise"><p v-for="(p, i) in about.story.pastor" :key="i">{{ p }}</p></div>
        <span class="way way--bio" data-way="97" aria-hidden="true" />
      </div>
    </div>
  </section>

  <JoinUs />
  <NextChapter ground />
</template>

<style scoped>
.way { position: absolute; left: 0; width: 1px; height: 1px; }

/* --- The lawn --- */
.beliefs { position: relative; display: flow-root; }
.lawn { --edge: clamp(28px, 5vw, 84px); position: relative; z-index: 2; margin-block-start: calc(1px - var(--edge)); }
.lawn__frame {
  height: min(112vw, 92svh);
  overflow: hidden;
  /* the photograph itself has the brushed edge of the ground (.ground--torn) */
  mask:
    var(--brush-edge) 0 0 / max(100%, 900px) var(--edge) no-repeat,
    linear-gradient(#000 0 0) 0 100% / 100% calc(100% - var(--edge) + 1px) no-repeat;
}
.lawn__frame :deep(.responsive-image) { height: 100%; aspect-ratio: auto !important; }
.lawn__frame :deep(img) { object-position: 62% 60%; transform-origin: 60% 50%; }
[data-motion='full'] .lawn__frame :deep(img) { scale: calc(1.16 - var(--p) * 0.16); }
.lawn figcaption { margin-block-start: var(--s-3); }
.way--under { top: min(90vw, 70svh); }
.way--out { top: calc(min(112vw, 92svh) + 6rem); }

/* --- Our Beliefs --- */
.beliefs__in { display: grid; gap: var(--s-6); padding-block: var(--s-8) var(--s-9); }
.beliefs__text { max-width: 12.5em; font-weight: 480; text-wrap: pretty; }
.way--swing { top: 88%; }
/* From tablets up the words keep to the right two thirds and the line has the rest. */
@media (min-width: 48rem) {
  .story__open { padding-inline-start: 28%; }
  .beliefs__in > *, .lawn__caption { margin-inline-start: 28%; }
}
@media (min-width: 60rem) {
  .story__open { padding-inline-start: 33.333%; }
  .beliefs__in > *, .lawn__caption { margin-inline-start: 33.333%; }
}

/* --- Closing --- */
.closing { --gap: clamp(var(--s-9), 34svh, 22rem); position: relative; padding-block: var(--s-9) var(--gap); }
.closing__text { max-width: 20em; font-weight: 480; }
.way--rise { top: 3rem; }
.way--closing { top: calc(100% - var(--gap)); }
.way--cross { top: calc(100% - var(--gap) * 0.5); }
/* room for the cross in a low window */
@media (min-width: 30rem) { .closing { --gap: clamp(17rem, 34svh, 22rem); } }
@media (min-width: 48rem) { .closing { --gap: clamp(21rem, 34svh, 22rem); } }

@media (max-width: 47.99rem) {
  /* reading text leaves the line its margin */
  .beliefs__text, .closing__text, .story__opening, .story__bio { padding-inline-end: var(--s-4); }
  .closing__text { font-size: min(var(--h-m), 9.4vw); } /* "nondenominational" stays whole */
}
@media (min-width: 48rem) and (max-width: 59.99rem) { .closing__text { padding-inline-end: 8%; } }

/* --- Our Story --- */
.story { position: relative; padding-block: var(--s-6) var(--s-9); }
.story__open, .story__pastor { display: grid; gap: var(--s-6); }
.story__quote { max-width: 12em; margin-block: var(--s-9); }
.story__bio { display: grid; gap: 1em; max-width: 26em; }
.story__opening { max-width: 26em; }
.story__open, .story__quote, .story__pastor { position: relative; }
.way--bio { top: 100%; }
@media (min-width: 48rem) { .way--bio { display: none; } }
.way--story { top: 14%; }
.way--turn { top: 88%; }
.way--quote { top: 12%; }
.way--after { top: 100%; }
@media (max-height: 38rem) { .way--quote { top: 2%; } }
@media (max-width: 47.99rem) {
  .way--swing { top: calc(100% - var(--s-9)); }
  .way--story { top: -1rem; }
  .way--turn { top: calc(100% + 0.75rem); }
  .story__quote { margin-block-start: calc(var(--s-9) + 1.5rem); }
  .way--quote { top: -0.5rem; }
}
@media (min-width: 48rem) {
  .story__quote { max-width: min(12em, 84%); margin-block-start: clamp(var(--s-9) + var(--s-6), 38svh, 24rem); }
}
@media (min-width: 60rem) {
  .story__pastor { grid-template-columns: 1fr 2fr; align-items: baseline; gap: 0; }
}
/* the line hangs close beside the biography here */
@media (min-width: 60rem) and (max-width: 73.99rem) { .story__bio { max-width: 22em; } }
@media print {
  .lawn { margin-block-start: 1rem; }
  .lawn__frame { height: auto; mask: none; }
  .lawn__frame :deep(.responsive-image) { height: auto; }
}
</style>

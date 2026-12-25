<script setup lang="ts">
import { chapters } from '@/content/chapters'
import { sisterChurchesPage as page } from '@/content/pages/sisterChurchesPage'
import { usePageMeta } from '@/composables/usePageMeta'
import ChapterOpening from '@/components/ChapterOpening.vue'
import NextChapter from '@/components/NextChapter.vue'
import ResponsiveImage from '@/components/ResponsiveImage.vue'
import SisterSunday from '@/components/SisterSunday.vue'
import SplitText from '@/components/SplitText.vue'

const chapter = chapters.find(c => c.id === 'sister-churches')!
usePageMeta(chapter) // (its photograph belongs to one of the sister churches: nobody has asked it whether we may send that along with our links)

/** The first sentence of the quote is set large; the rest follows it. */
const [, voices = '', shared = ''] = page.together.quote.match(/^(.+?[.!?])\s+(.+)$/) ?? [null, page.together.quote]
</script>

<template>
  <ChapterOpening class="sisters" :title="chapter.title" :epigraph="chapter.epigraph" sky="0.3,0.44" land />

  <!-- The people we stand beside. -->
  <section class="together ground ground--torn ground--torn-end" data-tone="morning" aria-labelledby="together-heading">
    <span class="way way--ground" data-way="78" data-way-s="66" aria-hidden="true" />
    <figure class="photo" data-scrub="1,0">
      <span class="way way--behind" data-way="85" data-way-s="82" aria-hidden="true" />
      <div class="photo__frame over" data-reveal="sweep"><ResponsiveImage :name="page.plate.image" :alt="page.plate.alt" sizes="(min-width: 48rem) 90vw, 125vw" /></div>
      <figcaption class="photo__words ui soft over"><span>{{ page.plate.caption }}</span> <span>{{ page.plate.credit }}</span></figcaption>
    </figure>
    <span class="way way--beside" data-way="98" data-way-s="97" aria-hidden="true" />
    <div class="wrap together__words">
      <SplitText as="h2" id="together-heading" class="heading" data-reveal="words" :text="page.together.heading" />
      <div class="together__text" data-reveal="rise">
        <p v-for="v in page.together.verses" :key="v" class="lead">{{ v }}</p>
      </div>
    </div>
    <!-- The sky behind the ground moves on to full morning before the names rise into it. -->
    <span class="way way--hour" data-sky="0.82" aria-hidden="true" />
  </section>

  <SisterSunday />

  <!-- What the names have just shown. -->
  <section class="voices ground ground--torn-end" data-tone="morning">
    <!-- The line went off the page beside the address; it comes back once the ground is clear. -->
    <span class="way way--off" data-way="103" data-way-s="105" aria-hidden="true" />
    <span class="way way--out" data-way="96" data-way-s="97" aria-hidden="true" />
    <blockquote class="wrap red-letter">
      <p class="poster voices__first" data-reveal="words"><SplitText :text="voices" /></p>
      <p v-if="shared" class="heading heading--m voices__rest" data-reveal="rise">{{ shared }}</p>
    </blockquote>
    <!-- phones: down to the last word at the edge, then across to the notes -->
    <span class="way way--past" data-way="97" aria-hidden="true" />
    <!-- Different voices: two notes under one beam. -->
    <span class="way way--notes" data-way="82 pair" data-way-s="66 pair" aria-hidden="true" />
    <span class="way way--edge" data-way="92" data-way-s="95" aria-hidden="true" />
  </section>

  <NextChapter />
</template>

<style scoped>
.way { position: absolute; left: 0; width: 1px; height: 1px; }

/* One word to a line: the way out of the page stays clear of the title. */
.sisters :deep(.opening__title) { max-width: 8ch; }

/* --- The photograph: from the left edge almost to the right one --- */
.together { position: relative; padding-block: var(--s-7) var(--s-9); }
/* the line runs on over the torn edge into the sky */
.has-sky .together::after { z-index: 0; }
.photo { position: relative; }
.photo__frame { width: 91%; aspect-ratio: 3 / 2; overflow: hidden; }
.photo__frame :deep(.responsive-image) { height: 100%; }
.photo__frame :deep(img) { object-position: 50% 62%; scale: calc(1.14 - var(--p, 1) * 0.14); }
.photo__words { margin-block-start: var(--s-3); padding-inline: var(--gutter); }
.photo__words span { display: block; text-wrap: balance; }
.way--ground { top: 3rem; } /* (closer to the point above it the line has a knee) */
.way--behind { top: 40%; }
.way--beside { top: 68%; }
.way--hour { top: 30%; }

.together__words { display: grid; gap: var(--s-5) var(--s-7); padding-block-start: var(--s-8); }
.together__text { max-width: 23em; }
.together__text .lead { text-wrap: balance; }
@media (min-width: 60rem) {
  .together__words { grid-template-columns: 1fr 1fr; }
  .together__text { padding-block-start: 0.5em; }
}
@media (max-width: 47.99rem) {
  .way--ground { top: 1.5rem; }
  .way--behind { top: calc(100% - 4rem); }
  .photo__frame { width: auto; margin-inline: var(--gutter); aspect-ratio: 4 / 5; }
  .photo__words { padding-inline-end: 27%; } /* the line comes out beside them */
  /* the pulpit and the pastor at the keyboard stay in the narrow picture */
  .photo__frame :deep(img) { object-position: 72% 50%; }
}

/* --- Different voices, one spirit --- */
.voices { --gap: clamp(17rem, 36svh, 22rem); position: relative; padding-block: var(--s-8) var(--gap); }
.voices__first { max-width: 9em; }
.voices__rest { max-width: 22em; margin-block-start: var(--s-6); }
.way--off { top: 0; }
.way--out { top: 40%; }
.way--notes { top: calc(100% - 12.5rem); }
@media (max-width: 47.99rem) {
  .way--out { top: 22%; }
  .way--past { top: calc(100% - var(--gap)); }
  .way--notes { top: calc(100% - 9.5rem); }
}
@media (min-width: 48rem) { .way--past { display: none; } }
/* room for the notes in a low window */
@media (min-width: 30rem) and (max-width: 62rem) and (max-height: 55rem) {
  .voices { --gap: 22rem; }
  .way--notes { top: calc(100% - 10.5rem); }
}
.way--edge { top: calc(100% - 1rem); }
</style>

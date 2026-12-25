<script setup lang="ts">
import { RouterLink } from 'vue-router'
import { chapters } from '@/content/chapters'
import { visit } from '@/content/pages/visit'
import { site } from '@/content/site'
import { usePageMeta } from '@/composables/usePageMeta'
import ChapterOpening from '@/components/ChapterOpening.vue'
import ExternalLink from '@/components/ExternalLink.vue'
import NextChapter from '@/components/NextChapter.vue'
import SplitText from '@/components/SplitText.vue'
import VisitMorning from '@/components/VisitMorning.vue'
import VisitQuestions from '@/components/VisitQuestions.vue'
import IconArrow from '@/components/icons/IconArrow.vue'
import IconCalendar from '@/components/icons/IconCalendar.vue'
import IconPin from '@/components/icons/IconPin.vue'

const chapter = chapters.find(c => c.id === 'visit')!
usePageMeta(chapter)

const { sentence } = visit.whenWhere
const notes = [visit.wear, visit.parking, visit.kids, visit.accessibility].filter(note => note.verses.length)
</script>

<template>
  <ChapterOpening :title="chapter.title" :epigraph="chapter.epigraph" sky="0.16,0.32" land />

  <!-- When and where: one sentence, as big as the page. -->
  <section id="when-where" class="where ground ground--torn ground--torn-end" data-tone="morning" aria-labelledby="when-where-heading">
    <span class="way way--a" data-way="87" data-way-s="2.4" aria-hidden="true" />
    <span class="way way--a2" data-way="95.2" data-way-s="2.4" aria-hidden="true" />
    <div class="wrap">
      <div class="where__top">
        <h2 id="when-where-heading" class="heading heading--m">{{ visit.whenWhere.heading }}</h2>
        <p class="lead" data-reveal="rise">{{ visit.intro }}</p>
      </div>
      <p class="where__time poster poster--l" data-reveal="words">
        <SplitText class="where__join" :text="sentence.gather" />{{ ' ' }}<SplitText class="where__fact red-letter" :text="sentence.time" />
      </p>
      <div class="where__gap" aria-hidden="true">
        <span class="way way--b" data-way="95" data-way-s="2.4" />
        <span class="way way--b2" data-way="54" data-way-s="44 loop" />
      </div>
      <div class="where__place">
        <span class="way way--c" data-way="12 loop" data-way-s="97" aria-hidden="true" />
        <p class="heading where__address" :class="{ 'where__address--long': sentence.street.length > 18 }" data-reveal="words">
          <SplitText class="where__join" :text="sentence.at" />{{ ' ' }}<SplitText :text="sentence.street" />{{ ' ' }}<SplitText class="where__fact" :text="sentence.city" />
        </p>
        <p class="actions where__actions">
          <ExternalLink :href="site.address.mapsUrl" class="button"><IconPin /> {{ visit.whenWhere.directionsLabel }}</ExternalLink>
          <a :href="site.calendarFile" class="link"><IconCalendar /> {{ visit.whenWhere.calendarLabel }}</a>
        </p>
        <p class="lead soft where__online">{{ visit.whenWhere.online }}</p>
      </div>
    </div>
    <span class="way way--d" data-way="9" data-way-s="97" aria-hidden="true" />
  </section>

  <VisitMorning />

  <!-- What people ask themselves in the car. -->
  <section class="notes ground ground--torn section" data-tone="morning">
    <span class="way way--e" data-way="95" data-way-s="97" aria-hidden="true" />
    <div class="wrap notes__list">
      <div v-for="note in notes" :key="note.heading" class="note">
        <h2 class="heading note__title">{{ note.heading }}</h2>
        <div class="lead note__text"><p v-for="(v, i) in note.verses" :key="i">{{ v }}</p></div>
      </div>
    </div>
    <span class="way way--f" data-way="95" data-way-s="97" aria-hidden="true" />
  </section>

  <section id="online" class="online ground" data-tone="morning" aria-labelledby="online-heading">
    <span class="way way--g" data-way="12" data-way-s="2.4" aria-hidden="true" />
    <div class="wrap">
      <div class="online__in">
        <SplitText as="h2" id="online-heading" class="poster" data-reveal="words" :text="visit.online.heading" />
        <p v-for="(v, i) in visit.online.verses" :key="i" class="lead online__text">{{ v }}</p>
        <p><RouterLink :to="visit.online.link.to" class="link">{{ visit.online.link.label }} <IconArrow /></RouterLink></p>
      </div>
    </div>
    <span class="way way--h" data-way="13" data-way-s="2.4" aria-hidden="true" />
  </section>

  <section id="questions" class="questions ground ground--torn-end section" data-tone="morning" aria-labelledby="faq-heading">
    <!-- "What is the music like?" -->
    <span class="way way--i" data-way="82 eighth:0.9" data-way-s="52 quarter:0.9" aria-hidden="true" />
    <span class="way way--i2" data-way="95" data-way-s="97" aria-hidden="true" />
    <div class="wrap">
      <SplitText as="h2" id="faq-heading" class="poster questions__heading" data-reveal="words" :text="visit.faq.heading" />
      <VisitQuestions class="questions__list" />
    </div>
    <span class="way way--j" data-way="95" data-way-s="97" aria-hidden="true" />
  </section>

  <NextChapter />
</template>

<style scoped>
.way { position: absolute; left: 0; width: 1px; height: 1px; }

/* --- When & Where --- */
.where { position: relative; padding-block: var(--s-8) var(--s-9); }
.where__top { display: grid; gap: var(--s-5) var(--s-7); }
.where__top .lead { max-width: 22em; }
.where__time { margin-block-start: var(--s-8); margin-inline-start: -0.04em; }
.where__join { color: var(--fg-soft); font-weight: 340; }
.where__fact { display: block; }
.where__gap { position: relative; height: clamp(7rem, 19vw, 19rem); }
.where__actions { margin-block-start: var(--s-7); }
.where__online { max-width: 22em; margin-block-start: var(--s-6); }
.way--a { top: 2%; }
@media (min-width: 75rem) { .way--a { top: calc(2% + 4.5rem); } } /* (closer to the point above it the line has a knee) */
.way--a2 { top: 24%; }
.way--b { top: 6%; }
.way--b2 { top: 50%; }
.way--d { top: 94%; }

/* --- Notes --- */
.note { display: grid; gap: var(--s-4) var(--s-7); padding-block: clamp(2rem, 4.4vw, 4.5rem); border-block-start: 1px solid var(--rule); }
.note:last-child { border-block-end: 1px solid var(--rule); }
.note__text { max-width: 25em; }
.way--e { top: 12%; }
.way--f { top: 88%; }

/* --- Online --- */
.online { position: relative; padding-block: var(--s-9); }
.online__text { max-width: 27em; margin-block: var(--s-5) var(--s-4); }
.way--g { top: 30%; }
.way--h { top: 64%; }

/* --- Questions --- */
.questions { padding-block-start: var(--s-7); }
.questions__heading { max-width: 8em; margin-block-end: var(--s-8); }
.way--i { top: calc(6% + 2rem); }
.way--i2 { top: calc(6% + 14rem); }
.way--j { top: 82%; }

@media (max-width: 47.99rem) {
  .where__top .lead, .where__online, .note__text, .online__text { max-width: 92%; }
  /* the line leans in here: over the rules, as a pen runs over a ruled page, but under the words */
  .notes__list { z-index: auto; }
  .note > * { position: relative; z-index: 2; }
  .where__gap { height: 10rem; }
  .way--a { top: calc(var(--s-8) - 1rem); }
  .way--b { top: 0; }
  .way--b2 { top: 24%; }
  .way--e { top: calc(var(--s-9) - 1rem); }
  .way--f { top: calc(100% - var(--s-9)); }
  .way--g { top: calc(var(--s-9) - 1.5rem); }
  .way--h { top: calc(100% - var(--s-9) + 0.5rem); }
  .questions { padding-block-start: calc(var(--s-7) + max(4rem, 12vw)); }
  .way--i { top: calc(6.8vw - 0.75rem); } /* the note stands in the middle of the gap, and grows with the page */
  .way--i2 { top: calc(var(--s-7) + max(3rem, 16vw - 1rem)); } /* lower than the foot of the note */
  .questions__list { margin-inline-end: var(--s-3); } /* the marks stand clear of the line */
}
@media (min-width: 37.5rem) and (max-width: 47.99rem) { .way--b { top: 2.25rem; } .way--b2 { top: 42%; } } /* past the comma first */
@media (min-width: 48rem) {
  .where__top { grid-template-columns: 32% 1fr; column-gap: 0; }
  .where__top .heading { padding-inline-end: var(--s-6); } /* (on two lines rather than close to the paragraph) */
  .where__place, .online__in { margin-inline-start: 32%; }
  .notes__list { padding-inline-end: 7%; }
  .note { grid-template-columns: 40% minmax(0, 1fr); column-gap: 0; align-items: baseline; }
  .questions__list { margin-inline-end: 12%; }
}
@media (min-width: 48rem) and (max-width: 59.99rem) {
  .where__top .lead { max-width: 80%; }
  .note__title { font-size: var(--h-m); }
}
@media (max-width: 59.99rem) {
  /* The street stays whole: "at" takes a line of its own, as "We gather" does. */
  .where__address { font-size: min(var(--h-l), 10vw); }
  .where__address .where__join { display: block; }
}
@media (min-width: 60rem) {
  .where__address:not(.where__address--long) { margin-inline-end: calc(-1 * var(--gutter)); text-wrap: wrap; } /* one line; more only in large reader font sizes */
  .note { grid-template-columns: 1fr 1fr; column-gap: var(--s-7); }
}
</style>

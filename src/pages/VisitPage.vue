<script setup lang="ts">
import { RouterLink } from 'vue-router'
import { chapters } from '@/content/chapters'
import { visit } from '@/content/pages/visit'
import { site } from '@/content/site'
import { usePageMeta } from '@/composables/usePageMeta'
import ChapterOpening from '@/components/ChapterOpening.vue'
import Verse from '@/components/Verse.vue'
import CrossRef from '@/components/CrossRef.vue'
import ExternalLink from '@/components/ExternalLink.vue'
import IconPin from '@/components/icons/IconPin.vue'
import IconCalendar from '@/components/icons/IconCalendar.vue'
import IconArrow from '@/components/icons/IconArrow.vue'

const chapter = chapters.find(c => c.id === 'visit')!
usePageMeta(chapter)

/** The four practical notes, set as margin cross-references. */
const practical = [visit.wear, visit.parking, visit.kids, visit.accessibility]
</script>

<template>
  <div class="visit">
    <ChapterOpening :numeral="chapter.numeral" :title="chapter.title" :epigraph="chapter.epigraph" />

    <div class="prose visit__intro">
      <Verse drop-cap>{{ visit.intro }}</Verse>
    </div>

    <section id="when-where" class="section" aria-labelledby="when-where-heading">
      <h2 id="when-where-heading" class="section-heading">{{ visit.whenWhere.heading }}</h2>
      <div class="prose">
        <Verse v-for="(v, i) in visit.whenWhere.verses" :key="i" :n="i + 1">{{ v }}</Verse>
      </div>
      <p class="when-where__links">
        <ExternalLink :href="site.address.mapsUrl" class="button"><IconPin /> {{ visit.whenWhere.directionsLabel }}</ExternalLink>
        <a :href="site.calendarFile" class="text-link"><IconCalendar /> {{ visit.whenWhere.calendarLabel }}</a>
      </p>
    </section>

    <span class="fleuron" aria-hidden="true">❦</span>

    <section id="first-sunday" class="section" aria-labelledby="first-sunday-heading">
      <h2 id="first-sunday-heading" class="section-heading">{{ visit.firstSunday.heading }}</h2>
      <p class="visit__lead">{{ visit.firstSunday.intro }}</p>
      <!-- data-motion*: hooks for the lazy motion layer (src/motion); they change nothing by themselves -->
      <ol class="timeline" data-motion="timeline">
        <li v-for="(step, i) in visit.firstSunday.steps" :key="i" class="timeline__step" data-motion-part="step">
          <span class="timeline__time" data-motion-part="time">{{ 'time' in step ? step.time : '' }}</span>
          <div class="timeline__body" data-motion-part="body">
            <h3 class="timeline__title" data-motion-part="title">{{ step.title }}</h3>
            <p class="timeline__text" data-motion-part="text">{{ step.text }}</p>
          </div>
        </li>
      </ol>
    </section>

    <div class="section practical">
      <CrossRef v-for="note in practical" :key="note.heading" :title="note.heading">
        <p v-for="(v, i) in note.verses" :key="i">{{ v }}</p>
      </CrossRef>
    </div>

    <section id="online" class="section" aria-labelledby="online-heading">
      <h2 id="online-heading" class="section-heading">{{ visit.online.heading }}</h2>
      <div class="prose">
        <Verse v-for="(v, i) in visit.online.verses" :key="i">{{ v }}</Verse>
        <p class="online__link">
          <RouterLink :to="visit.online.link.to" class="text-link">{{ visit.online.link.label }} <IconArrow /></RouterLink>
        </p>
      </div>
    </section>

    <span class="fleuron" aria-hidden="true">❦</span>

    <section id="questions" class="section" aria-labelledby="faq-heading">
      <h2 id="faq-heading" class="section-heading">{{ visit.faq.heading }}</h2>
      <div class="faq">
        <details v-for="(item, i) in visit.faq.items" :key="i" class="faq__item">
          <summary class="faq__q">{{ item.q }}</summary>
          <p class="faq__a">{{ item.a }}</p>
        </details>
      </div>
    </section>
  </div>
</template>

<style scoped>
.visit__intro { margin-inline: auto; margin-block-end: var(--space-2xl); }
.visit__lead { font-style: italic; color: var(--ink-soft); margin-block: calc(var(--space-s) * -1) var(--space-l); }

.when-where__links {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-s) var(--space-l);
  margin-block-start: var(--space-l);
}

/* "Your first Sunday": an order of service with the times in the rubric margin. */
.timeline {
  list-style: none;
  padding: 0;
  margin: 0;
  max-width: var(--measure);
}
.timeline__step {
  display: grid;
  grid-template-columns: var(--col-time) 1fr;
  gap: var(--space-m);
  align-items: baseline;
}
.timeline__time {
  font-family: var(--font-ui);
  font-size: var(--step--2);
  font-weight: 500;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  font-variant-numeric: lining-nums;
  color: var(--rubric);
  text-align: end;
}
.timeline__body {
  position: relative;
  /* + 1px: the gilt rule, drawn by ::after below instead of a border */
  padding-inline-start: calc(var(--space-m) + 1px);
  padding-block-end: var(--space-m);
}
.timeline__step:last-child .timeline__body { padding-block-end: 0; }
/* The gilt rule and the rubric bullet are pseudo-elements so the motion layer can draw them
   with transforms alone (it tweens --tl-rule / --tl-dot on the body; both rest at 1). */
.timeline__body::after {
  content: '';
  position: absolute;
  inset-block: 0;
  inset-inline-start: 0;
  width: 1px;
  background: var(--gilt);
  transform: scaleY(var(--tl-rule, 1));
  transform-origin: top;
}
.timeline__body::before {
  content: '';
  position: absolute;
  z-index: 1;
  inset-inline-start: calc(var(--space-2xs) / -2 + 0.5px);
  inset-block-start: 0.55em;
  width: var(--space-2xs);
  height: var(--space-2xs);
  border-radius: 50%;
  background: var(--rubric);
  transform: scale(var(--tl-dot, 1));
}
/* Backgrounds are dropped in forced-colours mode (the rule used to be a border). */
@media (forced-colors: active) {
  .timeline__body::after, .timeline__body::before { background: CanvasText; }
}
.timeline__title {
  font-family: var(--font-display);
  font-weight: 600;
  font-size: var(--step-2);
  line-height: 1.15;
}
.timeline__text { margin-block-start: var(--space-3xs); color: var(--ink-soft); }
@media (max-width: 480px) {
  .timeline__step { gap: var(--space-s); }
}

/* Four notes: 2 × 2 on the sheet (never a 3 + 1 orphan), stacked on phones. */
.practical { display: grid; gap: var(--space-m); grid-template-columns: repeat(auto-fit, minmax(min(100%, var(--col-note)), 1fr)); }
.practical :deep(.cross-ref__title) { font-size: var(--step-1); }

.online__link { margin-block-start: var(--space-m); }

/* FAQ — native <details>, set like numbered marginal questions. */
.faq { max-width: var(--measure); border-top: 1px solid var(--rule); }
.faq__item { border-bottom: 1px solid var(--rule); }
.faq__q {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: var(--space-s);
  padding-block: var(--space-s);
  cursor: pointer;
  list-style: none;
  font-family: var(--font-display);
  font-weight: 600;
  font-size: var(--step-1);
  line-height: 1.25;
  color: var(--ink);
}
.faq__q::-webkit-details-marker { display: none; }
.faq__q::after {
  content: '+';
  flex: none;
  font-family: var(--font-display);
  font-size: var(--step-2);
  line-height: 1;
  color: var(--rubric);
}
.faq__item[open] > .faq__q::after { content: '−'; }
.faq__q:hover { color: var(--rubric); }
.faq__a {
  padding-block-end: var(--space-s);
  padding-inline-start: var(--space-m);
  /* gilt hairline, not the rubric bar: the rubric bar is RedLetter's signature */
  border-inline-start: 1px solid var(--gilt);
  margin-block-end: var(--space-s);
  font-style: italic;
  color: var(--ink-soft);
}
</style>

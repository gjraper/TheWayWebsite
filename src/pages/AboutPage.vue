<script setup lang="ts">
import { chapters } from '@/content/chapters'
import { about } from '@/content/pages/about'
import { usePageMeta } from '@/composables/usePageMeta'
import ChapterOpening from '@/components/ChapterOpening.vue'
import Plate from '@/components/Plate.vue'
import Verse from '@/components/Verse.vue'
import RedLetter from '@/components/RedLetter.vue'
import JoinUs from '@/components/JoinUs.vue'

const chapter = chapters.find(c => c.id === 'about')!
usePageMeta(chapter)
</script>

<template>
  <div class="about">
    <ChapterOpening :numeral="chapter.numeral" :title="chapter.title" :epigraph="chapter.epigraph" />

    <Plate :image="about.plate.image" :alt="about.plate.alt" numeral="II" :caption="about.plate.caption" />

    <section id="beliefs" class="section" aria-labelledby="beliefs-heading">
      <h2 id="beliefs-heading" class="section-heading">{{ about.beliefs.heading }}</h2>
      <div class="prose">
        <Verse v-for="(v, i) in about.beliefs.verses" :key="i" :drop-cap="i === 0">{{ v }}</Verse>
        <Verse>{{ about.beliefs.truthsIntro }}</Verse>
      </div>

      <!-- data-motion*: hooks for the lazy motion layer (src/motion); they change nothing by themselves -->
      <ol class="truths" aria-label="Five core truths" data-motion="truths">
        <li v-for="(t, i) in about.beliefs.truths" :key="i" class="truths__item" data-motion-part="item">
          <span class="truths__n" aria-hidden="true" data-motion-part="numeral">{{ i + 1 }}</span>
          <span class="truths__text" data-motion-part="text">{{ t }}</span>
        </li>
      </ol>

      <div class="prose">
        <Verse>{{ about.beliefs.closing }}</Verse>
      </div>
    </section>

    <span class="fleuron" aria-hidden="true">❦</span>

    <section id="story" class="section" aria-labelledby="story-heading">
      <h2 id="story-heading" class="section-heading">{{ about.story.heading }}</h2>
      <div class="prose">
        <Verse drop-cap>{{ about.story.opening }}</Verse>
      </div>
      <div class="columns story__pastor">
        <RedLetter size="large">{{ about.story.quote }}</RedLetter>
        <div class="prose">
          <h3 class="label story__label">{{ about.story.pastorHeading }}</h3>
          <Verse v-for="(p, i) in about.story.pastor" :key="i" :n="i + 1">{{ p }}</Verse>
        </div>
      </div>
    </section>

    <JoinUs />
  </div>
</template>

<style scoped>
.truths {
  list-style: none;
  padding: 0;
  margin-block: var(--space-l);
  display: grid;
  gap: var(--space-s) var(--space-xl);
  counter-reset: truth;
}
@media (min-width: 900px) {
  .truths { grid-template-columns: 1fr 1fr; }
  .truths__item:last-child { grid-column: 1 / -1; justify-self: center; max-width: 30rem; text-align: center; }
  .truths__item:last-child .truths__n { margin-inline: auto; }
}
.truths__item {
  display: grid;
  grid-template-columns: auto 1fr;
  align-items: baseline;
  gap: var(--space-s);
  padding-block: var(--space-xs);
  border-bottom: 1px solid var(--rule);
}
@media (min-width: 900px) {
  .truths__item:last-child { grid-template-columns: 1fr; border-bottom: 0; }
}
.truths__n {
  font-family: var(--font-display);
  font-weight: 600;
  font-size: var(--step-3);
  line-height: 1;
  color: var(--gilt);
  min-width: 1.2ch;
}
.truths__text {
  font-family: var(--font-display);
  font-weight: 500;
  font-style: italic;
  font-size: var(--step-2);
  line-height: 1.25;
  color: var(--rubric);
}
.story__pastor { margin-block-start: var(--space-xl); align-items: start; }
.story__label { margin-block-end: var(--space-xs); }
</style>

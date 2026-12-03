<script setup lang="ts">
import { chapters } from '@/content/chapters'
import { watch } from '@/content/pages/watch'
import { sermons } from '@/content/sermons'
import { site } from '@/content/site'
import { formatDate } from '@/lib/dates'
import { usePageMeta } from '@/composables/usePageMeta'
import ChapterOpening from '@/components/ChapterOpening.vue'
import Verse from '@/components/Verse.vue'
import RedLetter from '@/components/RedLetter.vue'
import ExternalLink from '@/components/ExternalLink.vue'
import FacebookEmbed from '@/components/FacebookEmbed.vue'
import IconFacebook from '@/components/icons/IconFacebook.vue'
import IconArrow from '@/components/icons/IconArrow.vue'

const chapter = chapters.find(c => c.id === 'watch')!
usePageMeta(chapter)

/** "November 29, 2026" — formatted in UTC, so identical on the server and in every browser. */
const messages = sermons.map(s => ({
  ...s,
  dateLabel: formatDate(s.date, { year: 'numeric', month: 'long', day: 'numeric' }),
}))
</script>

<template>
  <div class="watch">
    <ChapterOpening :numeral="chapter.numeral" :title="chapter.title" :epigraph="chapter.epigraph" />

    <section class="section" aria-labelledby="live-heading">
      <h2 id="live-heading" class="section-heading">{{ watch.live.heading }}</h2>
      <div class="columns">
        <RedLetter size="large">{{ watch.live.text }}</RedLetter>
        <div class="prose">
          <Verse v-for="(v, i) in watch.live.verses" :key="i" :drop-cap="i === 0">{{ v }}</Verse>
          <p class="live__link">
            <ExternalLink :href="watch.live.link.href" class="button"><IconFacebook /> {{ watch.live.link.label }}</ExternalLink>
          </p>
        </div>
      </div>
    </section>

    <span class="fleuron" aria-hidden="true">❦</span>

    <section class="section" aria-labelledby="facebook-heading">
      <h2 id="facebook-heading" class="section-heading">{{ watch.facebook.heading }}</h2>
      <FacebookEmbed
        :page-url="site.social.facebook"
        :note="watch.facebook.note"
        :button="watch.facebook.button"
        :iframe-title="watch.facebook.iframeTitle"
        :fallback-label="watch.facebook.fallbackLabel"
      />
    </section>

    <span class="fleuron" aria-hidden="true">❦</span>

    <section class="section" aria-labelledby="messages-heading">
      <h2 id="messages-heading" class="section-heading">{{ watch.messages.heading }}</h2>
      <p class="messages__intro">{{ watch.messages.intro }}</p>
      <ol class="messages">
        <li v-for="m in messages" :key="m.date + m.title" class="messages__item">
          <time class="label messages__date" :datetime="m.date">{{ m.dateLabel }}</time>
          <div class="messages__body">
            <h3 class="messages__title">{{ m.title }}</h3>
            <p class="messages__meta">
              <span>{{ m.speaker }}</span>
              <span v-if="m.scripture"> · {{ watch.messages.scriptureLabel }}: <span class="messages__scripture">{{ m.scripture }}</span></span>
            </p>
          </div>
          <ExternalLink :href="m.url" class="text-link messages__watch">
            {{ watch.messages.watchLabel }}<span class="visually-hidden">: {{ m.title }}</span><IconArrow />
          </ExternalLink>
        </li>
      </ol>
      <p class="messages__all">
        <ExternalLink :href="watch.messages.allVideos.href" class="text-link"><IconFacebook /> {{ watch.messages.allVideos.label }}</ExternalLink>
      </p>
    </section>
  </div>
</template>

<style scoped>
.watch :deep(.columns) { align-items: center; }
.live__link { margin-block-start: var(--space-m); }

.messages__intro { font-style: italic; color: var(--ink-soft); margin-block: calc(var(--space-s) * -1) var(--space-l); }
.messages {
  list-style: none;
  padding: 0;
  margin: 0;
  border-top: 1px solid var(--rule);
}
.messages__item {
  display: grid;
  grid-template-columns: 1fr;
  gap: var(--space-3xs) var(--space-m);
  padding-block: var(--space-s);
  border-bottom: 1px solid var(--rule);
}
@media (min-width: 640px) {
  .messages__item {
    grid-template-columns: var(--col-date) 1fr auto;
    align-items: baseline;
  }
}
.messages__date { color: var(--rubric); }
.messages__title {
  font-family: var(--font-display);
  font-weight: 600;
  font-size: var(--step-2);
  line-height: 1.15;
}
.messages__meta { font-size: var(--step--1); color: var(--ink-muted); }
.messages__scripture { font-style: italic; color: var(--ink-soft); }
.messages__watch { justify-self: start; }
.messages__all { margin-block-start: var(--space-l); text-align: center; }
</style>

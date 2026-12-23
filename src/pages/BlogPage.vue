<script setup lang="ts">
import { onMounted } from 'vue'
import { RouterLink } from 'vue-router'
import { loadText, widestWord, posts } from '@/content/blog'
import { chapters } from '@/content/chapters'
import { blogWords } from '@/content/pages/blog'
import { usePageMeta } from '@/composables/usePageMeta'
import { formatDate } from '@/lib/dates'
import ChapterOpening from '@/components/ChapterOpening.vue'
import NextChapter from '@/components/NextChapter.vue'
import PostPhoto from '@/components/PostPhoto.vue'
import SplitText from '@/components/SplitText.vue'
import IconArrow from '@/components/icons/IconArrow.vue'

const chapter = chapters.find(c => c.id === 'blog')!
usePageMeta(chapter)

const [latest, ...earlier] = posts.map(p => ({ ...p, to: `/blog/${p.slug}`, dateLabel: formatDate(p.date, { year: 'numeric', month: 'long', day: 'numeric' }) }))

// The latest post is the likely next page; the others are fetched when a reader reaches for them.
const warm = (slug: string) => { loadText(slug).catch(() => {}) }
onMounted(() => { if (latest) warm(latest.slug) })
</script>

<template>
  <ChapterOpening class="head" :title="chapter.title" :epigraph="chapter.epigraph" sky="0.24,0.36" />

  <!-- The latest post, as large as the page. All of it is one link. -->
  <section v-if="latest" class="latest ground ground--torn" :class="{ 'ground--torn-end': !earlier.length }" data-tone="morning">
    <span class="way way--in" data-way="93" data-way-s="97" aria-hidden="true" />
    <article class="wrap latest__in" :class="{ 'latest__in--photo': latest.image }">
      <h2 class="poster latest__title" :style="{ '--widest': widestWord(latest.title) }" data-reveal="words"><RouterLink :to="latest.to" class="latest__link"><SplitText :text="latest.title" /></RouterLink></h2>
      <PostPhoto v-if="latest.image" class="latest__photo" :image="latest.image" crop />
      <div class="ui latest__facts">
        <p><time :datetime="latest.date">{{ latest.dateLabel }}</time></p>
        <p>{{ latest.author }}</p>
      </div>
      <div class="latest__say" data-reveal="rise">
        <p class="lead">{{ latest.summary }}</p>
        <p class="link latest__go" aria-hidden="true">{{ blogWords.read }} <IconArrow /></p>
      </div>
    </article>
    <span class="way way--turn" data-way="94" data-way-s="97" aria-hidden="true" />
    <span class="way way--knot" data-way="84 loop" data-way-s="82 loop" aria-hidden="true" />
  </section>

  <section v-if="earlier.length" class="earlier ground ground--torn-end" data-tone="morning" aria-labelledby="earlier-heading">
    <span class="way way--beside" data-way="96" data-way-s="97" aria-hidden="true" />
    <div class="wrap">
      <h2 id="earlier-heading" class="heading earlier__heading" data-reveal="words"><SplitText :text="blogWords.earlier" /></h2>
      <ol class="earlier__list">
        <li v-for="p in earlier" :key="p.slug" class="row" @pointerenter="warm(p.slug)" @focusin="warm(p.slug)">
          <h3 class="heading heading--m row__title"><RouterLink :to="p.to" class="row__link">{{ p.title }}</RouterLink></h3>
          <p class="ui row__date"><time :datetime="p.date">{{ p.dateLabel }}</time></p>
          <p class="soft row__summary">{{ p.summary }}</p>
        </li>
      </ol>
    </div>
    <span class="way way--end" data-way="96" data-way-s="97" aria-hidden="true" />
  </section>

  <NextChapter />
</template>

<style scoped>
.way { position: absolute; left: 0; width: 1px; height: 1px; }

/* The g of the title hangs low. */
.head :deep(.opening__epigraph) { margin-block-start: max(var(--s-5), calc(var(--x-l) * 0.2)); }

/* --- The latest --- */
.latest { --gap: clamp(13rem, 34svh, 21rem); position: relative; padding-block: var(--s-8) var(--gap); }
.latest__in { display: grid; gap: var(--s-6) var(--s-7); }
/* No larger than lets its widest word stand on one line (a letter is about 0.55 em wide). */
.latest__title { max-width: min(11em, 88%); margin-inline-start: -0.03em; font-size: max(var(--h-s), min(var(--x-m), (100vw - 2 * var(--gutter)) * 0.88 / (var(--widest) * 0.55))); }
.latest__title, .row__title { overflow-wrap: anywhere; }
.latest__link { text-decoration: none; }
.latest__link::after { content: ''; position: absolute; inset: 0; z-index: 3; }
.latest__link:focus-visible { outline: none; }
.latest__link:focus-visible::after { outline: 2px solid var(--focus); outline-offset: 6px; }
.latest__photo { margin-inline-end: calc(-1 * var(--gutter)); } /* to the edge of the page */
.latest__facts { font-size: var(--t-ui); color: var(--fg-soft); }
.latest__facts p:first-child { color: var(--fg); font-weight: 600; }
.latest__say { max-width: 24em; font-size: var(--t-l); }
.latest__go { margin-block-start: var(--s-4); }
.latest__in:hover .latest__go { background-size: 0 1.5px; background-position-x: 100%; }
.latest__go :deep(svg) { transition: transform var(--dur-2) var(--ease-out); }
.latest__in:hover .latest__go :deep(svg) { transform: translateX(0.3em); }
.way--in { top: var(--s-5); }
.way--turn { top: calc(100% - var(--gap)); }
.way--knot { top: calc(100% - var(--gap) * 0.72); }

/* --- The others --- */
.earlier { position: relative; padding-block: var(--s-5) var(--s-9); }
.earlier__heading { margin-block-end: var(--s-7); }
.earlier__list { list-style: none; padding: 0; margin-inline-end: 6%; }
.row { position: relative; display: grid; gap: var(--s-3) var(--s-6); padding-block: clamp(1.5rem, 2.8vw, 2.75rem); border-block-start: 1px solid var(--rule); }
.row:last-child { border-block-end: 1px solid var(--rule); }
.row__title { max-width: 18em; transition: transform var(--dur-3) var(--ease-out), color var(--dur-1); }
.row__link { text-decoration: none; }
.row__link::after { content: ''; position: absolute; inset: 0; }
.row__link:focus-visible { outline: none; }
.row__link:focus-visible::after { outline: 2px solid var(--focus); outline-offset: 2px; }
.row__date { order: -1; font-size: var(--t-ui); color: var(--fg-soft); }
.row__summary { max-width: var(--measure); }
.way--beside { top: 12%; }
.way--end { top: calc(100% - var(--s-8)); }

@media (hover: hover) {
  .row:hover .row__title { color: var(--accent); transform: translateX(0.6vw); }
}
@media (min-width: 48rem) {
  .latest__in { grid-template-columns: 28% minmax(0, 1fr); column-gap: 0; }
  .latest__title { grid-column: 1 / -1; }
  .latest__photo { grid-column: 2; }
  .latest__facts { grid-column: 1; padding-block-start: 0.5em; }
}
@media (min-width: 60rem) {
  .latest__in { grid-template-columns: 33.333% minmax(0, 1fr); }
  /* the list is 6% narrower than the page: its second column still stands under the text of the latest post */
  .row { grid-template-columns: calc(33.333% / 0.94 - var(--s-6)) minmax(0, 1fr); align-items: baseline; }
  .row__summary { grid-column: 2; }
}
@media print { .latest__go { display: none; } .latest__photo { margin-inline-end: 0; } }
</style>

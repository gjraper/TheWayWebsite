<script setup lang="ts">
import { onMounted } from 'vue'
import { RouterLink, onBeforeRouteUpdate, useRoute, useRouter } from 'vue-router'
import { useHead } from '@unhead/vue'
import { loadText, widestWord, openPost, posts, textOf } from '@/content/blog'
import { blogWords } from '@/content/pages/blog'
import { site } from '@/content/site'
import { SITE_URL, usePageMeta } from '@/composables/usePageMeta'
import { formatDate } from '@/lib/dates'
import ChapterOpening from '@/components/ChapterOpening.vue'
import NextChapter from '@/components/NextChapter.vue'
import PostPhoto from '@/components/PostPhoto.vue'
import IconArrow from '@/components/icons/IconArrow.vue'

// The address is fixed for the life of this component: App.vue makes a new one for every page.
const slug = String(useRoute().params.slug)
const at = posts.findIndex(p => p.slug === slug)
const post = posts[at]!
const text = textOf(slug)
/** The one before it in time: reading goes back from the newest. */
const next = posts[at + 1]
const dateLabel = (date: string) => formatDate(date, { year: 'numeric', month: 'long', day: 'numeric' })
/** Short titles are said louder. */
const voice = post.title.length < 18 ? 'loud' : post.title.length < 45 ? 'clear' : 'long'

onBeforeRouteUpdate(openPost)
onMounted(() => { if (next) loadText(next.slug).catch(() => {}) })

/* --- Links in the text are plain HTML: those to our own pages turn the page like any other. --- */
const router = useRouter()
function follow(e: MouseEvent) {
  const href = (e.target as Element).closest('a')?.getAttribute('href')
  if (!href?.startsWith('/') || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
  if (router.resolve(href).name === 'not-found') return // a file, such as a calendar
  e.preventDefault()
  void router.push(href)
}

/* --- For search engines and shared links --- */
const path = `/blog/${slug}`
usePageMeta({ title: post.title, description: post.summary, path })
const picture = SITE_URL && post.image ? `${SITE_URL}${post.image.src}` : undefined
const church = { '@type': 'Organization', name: site.name, ...(SITE_URL ? { url: SITE_URL } : {}) }
const jsonLd = {
  '@context': 'https://schema.org',
  '@type': 'BlogPosting',
  headline: post.title,
  description: post.summary,
  datePublished: post.date,
  author: [site.name, site.shortName].includes(post.author) ? church : { '@type': 'Person', name: post.author },
  publisher: church,
  ...(picture ? { image: { '@type': 'ImageObject', url: picture, width: post.image!.width, height: post.image!.height } } : {}),
  ...(SITE_URL ? { mainEntityOfPage: `${SITE_URL}${path}` } : {}),
}
// Later tags win over the ones every page has (usePageMeta).
useHead({
  meta: [
    { property: 'og:type', content: 'article' },
    { property: 'article:published_time', content: post.date },
    { property: 'article:author', content: post.author },
    ...(picture
      ? [
          { property: 'og:image', content: picture },
          { property: 'og:image:width', content: String(post.image!.width) },
          { property: 'og:image:height', content: String(post.image!.height) },
          { property: 'og:image:alt', content: post.image!.alt },
        ]
      : []),
  ],
  script: [{ type: 'application/ld+json', key: 'blog-post', textContent: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }],
})
</script>

<template>
  <ChapterOpening class="head" :class="`head--${voice}`" :style="{ '--widest': widestWord(post.title) }" :title="post.title" :epigraph="post.summary" sky="0.2,0.34">
    <div class="ui head__facts enter-soft">
      <p><time :datetime="post.date">{{ dateLabel(post.date) }}</time></p>
      <p>{{ post.author }}</p>
    </div>
  </ChapterOpening>

  <article class="post ground ground--torn ground--torn-end" data-tone="morning" aria-labelledby="page-title">
    <!-- The words keep to the right two thirds and the line has the rest. -->
    <span class="way way--in" data-way="17" data-way-s="97" aria-hidden="true" />
    <div class="wrap post__in">
      <PostPhoto v-if="post.image" class="post__photo" :image="post.image" />
      <!-- eslint-disable-next-line vue/no-v-html -- made by lib/postHtml.ts, which allows no HTML of its own -->
      <div class="post__text" @click="follow" v-html="text" />
      <nav class="post__more" :aria-label="blogWords.all">
        <RouterLink v-if="next" :to="`/blog/${next.slug}`" class="post__next">
          <span class="ui post__label">{{ blogWords.next }}</span>
          <span class="heading heading--m">{{ next.title }}</span>
          <span class="ui soft">{{ dateLabel(next.date) }}</span>
        </RouterLink>
        <p><RouterLink to="/blog" class="link"><IconArrow dir="left" /> {{ blogWords.all }}</RouterLink></p>
      </nav>
    </div>
    <span class="way way--mid" data-way="13" data-way-s="97" aria-hidden="true" />
    <span class="way way--end" data-way="16" data-way-s="97" aria-hidden="true" />
  </article>

  <NextChapter />
</template>

<style scoped>
.way { position: absolute; left: 0; width: 1px; height: 1px; }

/* --- The title: as large as its length allows, and its widest word on a phone (a letter is about 0.55 em wide) --- */
.opening.head { --over: calc(var(--nav-h) + 4.5rem); min-height: 80svh; padding-block-start: calc(var(--over) + 4.5rem); }
.head { --room: 0.82; }
.head :deep(.opening__title) {
  max-width: calc(100% * var(--room));
  font-size: max(var(--h-s), min(var(--say, var(--x-l)), (100vw - 2 * var(--gutter)) * var(--room) / (var(--widest) * 0.55)));
}
.head :deep(.opening__title), .post__next .heading { overflow-wrap: anywhere; } /* a web address as a title */
.head--loud :deep(.opening__epigraph) { margin-block-start: max(var(--s-5), calc(var(--x-l) * 0.2)); } /* room for a low g or p */
.head--clear :deep(.opening__title) { --say: var(--x-m); line-height: 0.95; letter-spacing: -0.035em; }
.head--long :deep(.opening__title) { --say: var(--h-l); line-height: 1; letter-spacing: -0.03em; }
.head__facts { margin-block-start: var(--s-5); font-size: var(--t-ui); color: var(--fg-soft); }
.head__facts p:first-child { color: var(--fg); font-weight: 600; }
/* However tall the title, the line passes between the menu and it, and goes down the open side. */
.head :deep(.opening__way) { top: calc(var(--over) + 1rem); }
.head :deep(.opening__way--over) { top: var(--over); }
.head :deep(.opening__way--side) { top: calc(var(--over) + 7rem); }
.head :deep(.opening__way--out) { top: 94%; }
/* On a short or narrow window a long title reaches down over the sunrise: a bank of night stands behind it. */
@media (max-height: 50rem), (max-width: 47.99rem) { .head--long { background: var(--bank-calm); } }

/* --- The post --- */
.post { position: relative; padding-block: var(--s-8) var(--s-9); }
/* minmax: a long web address in the text breaks instead of widening the page. */
.post__in { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--s-8); }
.post__photo { --full: calc(100% + 2 * var(--gutter)); margin-inline-start: calc(-1 * var(--gutter)); }
.way--in { top: var(--s-6); }
.way--mid { top: 60%; }
.way--end { top: calc(100% - var(--s-7)); }

.post__text { max-width: var(--measure); text-wrap: pretty; overflow-wrap: break-word; }
.post__text :deep(> * + *) { margin-block-start: 1.1em; }
.post__text :deep(> p:first-child) { font-size: var(--t-l); line-height: 1.42; }
.post__text :deep(:is(h2, h3)) { font-family: var(--font-display); font-variation-settings: var(--flare); text-wrap: balance; }
.post__text :deep(h2) { margin-block: 1.5em 0.55em; font-size: var(--h-m); font-weight: 580; line-height: 1.04; letter-spacing: -0.024em; }
.post__text :deep(h3) { margin-block: 1.7em 0.5em; font-size: var(--h-s); font-weight: 600; line-height: 1.15; letter-spacing: -0.015em; }
.post__text :deep(> :is(h2, h3):first-child) { margin-block-start: 0; }
.post__text :deep(:is(ul, ol)) { padding-inline-start: 1.4em; }
.post__text :deep(li + li) { margin-block-start: 0.5em; }
.post__text :deep(li > * + *) { margin-block-start: 0.5em; }
.post__text :deep(li::marker) { color: var(--accent); font-family: var(--font-ui); font-weight: 600; }
/* The red letter: what was said, as a Bible prints it. */
.post__text :deep(blockquote) { margin-block: 1.6em; color: var(--accent); font-family: var(--font-display); font-variation-settings: var(--flare); font-size: var(--h-s); font-weight: 580; line-height: 1.22; letter-spacing: -0.015em; text-wrap: balance; }
.post__text :deep(blockquote > * + *) { margin-block-start: 0.7em; }
/* A rule is one dry stroke. */
.post__text :deep(hr) { width: 9rem; height: 0.8rem; margin-block: 2.4em; border: 0; background: var(--dawn); mask: var(--brush-rule) 0 50% / 100% 100% no-repeat; }

/* --- On to the next --- */
.post__more { display: grid; gap: var(--s-6); max-width: var(--measure); }
.post__next { display: grid; gap: var(--s-3); padding-block: var(--s-6); border-block: 1px solid var(--rule); text-decoration: none; }
.post__label { font-size: var(--t-ui); color: var(--accent); }
.post__next .heading { transition: transform var(--dur-3) var(--ease-out), color var(--dur-1); }
.post__next:hover .heading { color: var(--accent); transform: translateX(0.6vw); }

@media (max-width: 47.99rem) {
  .head { --room: 0.94; }
  .post__text, .post__more { padding-inline-end: var(--s-5); } /* the line has this margin */
}
@media (min-width: 48rem) {
  .post__in > * { margin-inline-start: 28%; }
  .post__photo { --full: calc(72% + var(--gutter)); }
}
@media (min-width: 60rem) {
  .post__in > * { margin-inline-start: 33.333%; }
  .post__photo { --full: calc(66.667% + var(--gutter)); }
}
@media print {
  .post__more { display: none; }
  .post__in > * { margin-inline-start: 0; }
  .post__photo { --full: 100%; }
  .post__text :deep(hr) { height: 0; border-block-start: 1px solid; mask: none; }
  .post__text :deep(:is(h2, h3, blockquote)) { font-size: 14pt; }
  .post__text :deep(> p:first-child) { font-size: inherit; }
}
</style>

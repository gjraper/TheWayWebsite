<script setup lang="ts">
import { sermons } from '@/content/sermons'
import { watch } from '@/content/pages/watch'
import { formatDate } from '@/lib/dates'
import ExternalLink from './ExternalLink.vue'
import IconArrow from './icons/IconArrow.vue'

/** Recent messages as a list of titles (nothing at all while there are none). The whole row is the link; a stroke of first sun is pulled across it. */
const messages = sermons.map(s => ({
  ...s,
  // Formatted in UTC, so identical on the server and in every browser.
  dateLabel: formatDate(s.date, { year: 'numeric', month: 'long', day: 'numeric' }),
}))
</script>

<template>
  <ol v-if="messages.length" class="messages">
    <li v-for="m in messages" :key="m.date + m.title" class="messages__item">
      <h3 class="heading messages__title">{{ m.title }}</h3>
      <div class="ui messages__facts">
        <p><time :datetime="m.date">{{ m.dateLabel }}</time></p>
        <p>{{ m.speaker }}</p>
        <p v-if="m.scripture">{{ watch.messages.scriptureLabel }}: {{ m.scripture }}</p>
        <ExternalLink :href="m.url" class="messages__watch">
          {{ watch.messages.watchLabel }}<span class="visually-hidden">: {{ m.title }}</span> <IconArrow />
        </ExternalLink>
      </div>
    </li>
  </ol>
</template>

<style scoped>
.messages { list-style: none; padding: 0; }
.messages__item {
  position: relative;
  isolation: isolate;
  display: grid;
  gap: var(--s-4) var(--s-6);
  padding-block: clamp(1.4rem, 2.6vw, 2.5rem);
}
/* The stroke: loaded at the edge of the page, running dry as it reaches the date. */
.messages__item::before {
  content: '';
  position: absolute;
  inset: 0 calc(var(--gutter) * -1);
  z-index: -1;
  background: var(--gold);
  clip-path: polygon(0 11%, 34% 5%, 71% 8%, 100% 3%, 100% 89%, 58% 95%, 22% 91%, 0 96%);
  mask: var(--brush-sweep) 170% 50% / 165% 100% no-repeat;
  transition: mask-position var(--dur-3) var(--ease-out);
}
.messages__title { transition: transform var(--dur-3) var(--ease-out); }
.messages__facts { display: grid; grid-template-columns: 1fr auto; column-gap: var(--s-5); font-size: var(--t-ui); color: var(--fg-soft); transition: color var(--dur-1); }
.messages__watch { display: inline-flex; align-items: center; gap: 0.55em; min-height: var(--touch); grid-area: 1 / 2 / span 3 / 3; font-weight: 600; color: var(--fg); text-decoration: none; }
.messages__watch::after { content: ''; position: absolute; inset: 0; }
.messages__watch:focus-visible { outline: none; }
.messages__watch:focus-visible::after { outline: 2px solid var(--focus); outline-offset: 2px; }
.messages__watch :deep(svg) { transition: transform var(--dur-2) var(--ease-out); }

@media (min-width: 60rem) {
  .messages__item { grid-template-columns: 1fr var(--col-date); align-items: center; }
  .messages__facts { grid-template-columns: 1fr; }
  .messages__watch { grid-area: auto; }
}
@media (hover: hover) {
  .messages__item:hover::before { mask-position: 0 50%; }
  .messages__item:hover .messages__facts { color: var(--fg); }
  .messages__item:hover .messages__title { transform: translateX(0.8vw); }
  .messages__item:hover .messages__watch :deep(svg) { transform: translateX(0.3em); }
}
.messages__item:has(:focus-visible)::before { mask-position: 0 50%; }
</style>

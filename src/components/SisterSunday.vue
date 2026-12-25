<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { RouterLink } from 'vue-router'
import { congregations, oneAddress, sisterChurchesPage as page } from '@/content/pages/sisterChurchesPage'
import { site } from '@/content/site'
import ExternalLink from './ExternalLink.vue'
import SplitText from './SplitText.vue'
import IconFacebook from './icons/IconFacebook.vue'
import IconPin from './icons/IconPin.vue'

/**
 * One Sunday, one address. The address is the ground: it stands at the foot of the screen while
 * each congregation's name rises from behind it into the morning, in the order they gather.
 * The hours on the ground follow along. Without motion, on short screens and in print it is a
 * plain list with the address beneath it.
 */
const now = ref(congregations[0]!.id)
/** "10:30am" among them: on a phone they stand closer, to stay on one line. */
const longHours = congregations.map(c => c.hour ?? '').join('').length > 12
const list = ref<HTMLElement | null>(null)
let seen: IntersectionObserver | undefined

onMounted(() => {
  if (!('IntersectionObserver' in window) || !list.value) return
  seen = new IntersectionObserver((entries) => {
    for (const e of entries) if (e.isIntersecting) now.value = e.target.id
  }, { rootMargin: '-50% 0px -50% 0px' })
  for (const el of Array.from(list.value.children)) seen.observe(el)
})
onBeforeUnmount(() => seen?.disconnect())
</script>

<template>
  <section class="sunday" data-sky="0.82,1" data-tone="morning" aria-labelledby="community-heading">
    <span class="way way--in" data-way="98.2" data-way-s="97" aria-hidden="true" />
    <div class="wrap sunday__head">
      <SplitText as="h2" id="community-heading" class="heading" data-reveal="words" :text="page.community.heading" />
      <p class="lead">{{ page.community.intro }}</p>
    </div>

    <ol ref="list" class="sunday__list">
      <li v-for="(c, i) in congregations" :id="c.id" :key="c.id" class="church">
        <span class="way way--top" :data-way="i % 2 ? 1.8 : 98.2" :data-way-s="i % 2 ? 2.4 : 97" aria-hidden="true" />
        <div class="wrap church__in">
          <h3 class="poster poster--l church__name" :lang="c.lang">{{ c.name }}</h3>
          <div class="church__facts">
            <p class="subheading" :lang="c.lang">{{ c.service }}</p>
            <p class="church__links">
              <ExternalLink v-if="c.address && c.mapsUrl" :href="c.mapsUrl" class="link"><IconPin /> {{ c.address }}</ExternalLink>
              <ExternalLink v-if="c.facebookUrl" :href="c.facebookUrl" class="link"><IconFacebook /> {{ page.community.facebookLabel }}<span class="visually-hidden" :lang="c.lang">: {{ c.name }}</span></ExternalLink>
            </p>
          </div>
        </div>
        <!-- After the last name the line leaves the page, so the address never cuts it off (on phones only beside the address itself: `way--off` on the page). -->
        <span class="way way--foot" :data-way="i === congregations.length - 1 ? 103 : i % 2 ? 1.8 : 98.2" :data-way-s="i % 2 ? 2.4 : 97" aria-hidden="true" />
      </li>
    </ol>

    <div v-if="oneAddress" class="house ground ground--torn" data-keep="off">
      <div class="house__in">
        <p class="house__address heading">{{ site.address.street }}</p>
        <nav class="house__hours" :class="{ 'house__hours--long': longHours }" :aria-label="page.community.timesLabel">
          <template v-for="c in congregations" :key="c.id">
            <RouterLink v-if="c.hour" :to="{ hash: `#${c.id}` }" :aria-current-value="c.id === now ? 'location' : 'false'" class="house__hour heading heading--m" :class="{ 'is-now': c.id === now }">{{ c.hour }}<span class="visually-hidden" :lang="c.lang"> {{ c.name }}</span></RouterLink>
          </template>
        </nav>
      </div>
    </div>
  </section>
</template>

<style scoped>
.way { position: absolute; left: 0; width: 1px; height: 1px; }
.sunday { position: relative; color: var(--fg); }
.sunday__head { padding-block: var(--s-9) var(--s-7); }
.sunday__head .lead { margin-block-start: var(--s-4); }
.way--in { top: 0; }

/* --- Each congregation has the whole sky --- */
.sunday__list { list-style: none; padding: 0; }
.church { position: relative; display: grid; align-items: center; min-height: min(100svh, 58rem); padding-block: calc(var(--nav-h) + var(--s-4)) 12rem; }
.church__in { display: grid; gap: var(--s-6); }
.church__name { margin-inline-start: -0.04em; line-height: 0.95; }
.church__facts { display: grid; gap: var(--s-4) var(--s-7); }
.church__links { display: flex; flex-wrap: wrap; gap: var(--s-2) var(--s-6); }
/* focus never lands behind the address */
.church__links .link { scroll-margin-block: var(--s-9); }
.way--top { top: 16%; }
@media (min-width: 75rem) and (max-width: 82rem) { .way--top { top: 11%; } }
.way--foot { top: 91%; }

/* --- The address is the ground they stand on --- */
.house { position: relative; z-index: 3; margin-block-end: -1px; } /* (no seam of sky below it) */
.house__in {
  display: grid;
  gap: var(--s-3) var(--s-6);
  width: min(100% - 2 * var(--gutter), var(--page-max));
  margin-inline: auto;
  padding-block: var(--s-4) var(--s-5);
}
.house__address { margin-inline-start: -0.03em; }
.house__hours { display: flex; flex-wrap: wrap; gap: var(--s-6); }
.house__hour {
  position: relative;
  display: inline-grid;
  align-content: center;
  min-width: var(--touch);
  min-height: var(--touch);
  color: var(--fg-soft);
  text-decoration: none;
  white-space: nowrap;
  transition: color var(--dur-2);
}
.house__hour::after {
  content: '';
  position: absolute;
  inset-inline: 0;
  /* under the p of "12pm", not through it */
  bottom: -0.26em;
  height: 0.2em;
  background: var(--mark);
  mask: var(--brush-rule) 0 50% / 100% 100% no-repeat;
  transform: scaleX(0);
  transform-origin: 0 50%;
}
.house__hour:hover, .house__hour.is-now { color: var(--fg); }
.house__hour.is-now::after { transform: none; }
@media (forced-colors: active) { .house__hour::after { background: CanvasText; } }
[data-motion='full'] .house__hour::after { transition: transform var(--dur-3) var(--ease-out); }

@media (max-width: 47.99rem), (max-height: 38rem), (max-width: 59.99rem) and (max-height: 48rem) {
  /* the line is back at the edge before the name begins, in low windows too */
  .way--top { top: calc(var(--nav-h) * 0.75); }
  /* and leaves it soon after the last word: a long way down is a soft way across */
  .church:not(:last-child) .way--foot { top: calc(100% - 11rem); }
}
@media (max-width: 47.99rem) {
  /* one line on every phone, and no word wider than the screen in large reader font sizes */
  .house__address { font-size: min(var(--h-l), 10.4vw); }
  .church__name { font-size: min(var(--x-l), 16vw); }
}
@media (max-width: 26rem) { .house__hours--long { gap: var(--s-4); } }
@media (max-width: 22rem) {
  .church__links .link { font-size: var(--t-s); }
  .house__hours { gap: var(--s-5); }
  .house__hours--long { gap: var(--s-4); }
  .house__hours--long .house__hour { font-size: var(--h-s); }
}
@media screen and (min-height: 38rem) {
  .house { position: sticky; bottom: 0; }
}
@media (min-width: 60rem) {
  .house__address { white-space: nowrap; }
  /* a three-line name, its facts and the address fit one laptop screen */
  .church__name { font-size: min(var(--x-l), (100svh - 19rem) / 3.1); }
  .church__facts { grid-template-columns: 1fr auto; align-items: center; }
  .house__in { grid-template-columns: 1fr auto; align-items: end; }
}
</style>

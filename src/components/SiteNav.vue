<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import { chapters, chapterIndex } from '@/content/chapters'
import { site } from '@/content/site'
import { ui } from '@/content/ui'
import ExternalLink from './ExternalLink.vue'
import MotionToggle from './MotionToggle.vue'
import ServiceTime from './ServiceTime.vue'

const route = useRoute()
const current = computed(() => chapterIndex(route.path))
/** Short names in the bar; the menu shows every chapter with its numeral. */
const links = chapters.filter(c => c.id !== 'home')

/* --- The bar: takes the tone of whatever is under it, steps aside while reading down --- */
type Tone = 'night' | 'morning'
const tone = ref<Tone>('night')
const away = ref(false)
const solid = ref(false)
let lastY = 0
let queued = false
/** Where each ground begins and ends on the page: measured when the page changes, so that scrolling only has to read how far it is. */
let grounds: { top: number; bottom: number; tone: Tone }[] = []
/** (offsets, not boxes on the screen: what still waits to rise into its place counts where it will stand) */
const topOf = (el: Element | null): number => (el instanceof HTMLElement ? el.offsetTop + topOf(el.offsetParent) : 0)
function measure() {
  grounds = Array.from(document.querySelectorAll<HTMLElement>('main [data-tone], .site-footer[data-tone]'), (el) => {
    const top = topOf(el)
    return { top, bottom: top + el.offsetHeight, tone: el.dataset.tone as Tone }
  })
  look()
}
function look() {
  queued = false
  const y = window.scrollY
  away.value = y > 160 && y > lastY + 1 ? true : y < lastY - 1 || y <= 160 ? false : away.value
  solid.value = y > 40
  lastY = y
  tone.value = grounds.filter(g => g.top <= y + 40 && g.bottom > y + 40).pop()?.tone ?? 'night'
}
const onScroll = () => { if (!queued) { queued = true; requestAnimationFrame(look) } }
let sizes: ResizeObserver | null = null
onMounted(() => {
  measure()
  sizes = new ResizeObserver(measure)
  sizes.observe(document.body)
  window.addEventListener('scroll', onScroll, { passive: true })
})
onBeforeUnmount(() => { sizes?.disconnect(); window.removeEventListener('scroll', onScroll) })
watch(() => route.path, () => { requestAnimationFrame(measure) }, { flush: 'post' })

/* --- The menu --- */
const dialog = ref<HTMLDialogElement | null>(null)
const open = ref(false)
const show = () => { dialog.value?.showModal(); open.value = true }
const close = () => dialog.value?.close()
watch(() => route.path, close) // (also when the browser opened it, before the scripts ran)
</script>

<template>
  <header class="bar" :class="{ 'is-away': away, 'is-solid': solid }" :data-tone="tone">
    <!-- Shown when a keyboard reaches it. The other two switches stand at the foot of the page and in the menu: a long way through moving pages for whoever cannot bear them. -->
    <MotionToggle class="skip-link" data-tone="morning" />
    <RouterLink to="/" class="bar__logo" :aria-label="ui.nav.home"><span class="bar__mark" /></RouterLink>
    <nav class="bar__links ui" :aria-label="ui.nav.label">
      <RouterLink v-for="c in links" :key="c.id" :to="c.path" class="bar__link" :aria-current="chapters[current]?.id === c.id ? 'page' : undefined">
        {{ c.title }}
      </RouterLink>
    </nav>
    <!-- command: today's browsers open and close the menu by themselves while the scripts are still on their way, or if they never come (.prevent: once they are here, not both) -->
    <button type="button" class="bar__menu ui" command="show-modal" commandfor="menu" :aria-expanded="open" aria-haspopup="dialog" aria-controls="menu" @click.prevent="show">
      {{ ui.nav.menu }}<span class="bar__stroke" aria-hidden="true" />
    </button>
  </header>

  <dialog id="menu" ref="dialog" class="menu" data-tone="night" aria-labelledby="menu-title" @close="open = false">
    <div class="menu__top">
      <h2 id="menu-title" class="visually-hidden">{{ ui.nav.menuTitle }}</h2>
      <span class="bar__mark" aria-hidden="true" />
      <button type="button" class="bar__menu bar__menu--close ui" command="close" commandfor="menu" @click.prevent="close">{{ ui.nav.close }}</button>
    </div>
    <ol class="menu__list">
      <li v-for="(c, i) in chapters" :key="c.id" :style="{ '--i': i }">
        <RouterLink :to="c.path" class="menu__item" :aria-current="current === i ? 'page' : undefined" @click="close">
          <span class="menu__name poster">{{ c.id === 'home' ? ui.nav.welcome : c.title }}</span>
        </RouterLink>
      </li>
    </ol>
    <div class="menu__foot ui">
      <p><ServiceTime /></p>
      <p><ExternalLink :href="site.address.mapsUrl">{{ site.address.street }}, {{ site.address.city }}</ExternalLink></p>
      <MotionToggle />
    </div>
  </dialog>
</template>

<style scoped>
.bar {
  position: fixed;
  inset: 0 0 auto;
  z-index: 50;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--s-5);
  height: var(--nav-h);
  padding-inline: var(--gutter);
  color: var(--fg);
  transition: transform var(--dur-2) var(--ease-out), color var(--dur-1);
}
/* Back into the middle of a page: the bar is simply not there, instead of sliding away. */
[data-motion='calm'] .bar { transition: none; }
.bar::before {
  content: '';
  position: absolute;
  inset: 0;
  z-index: -1;
  background: var(--bg);
  opacity: 0;
  transition: opacity var(--dur-1), background-color var(--dur-1);
}
.bar.is-solid::before { opacity: 0.95; }
/* It stays for whoever goes through it by keyboard; not for a mouse or a finger that only left the focus there (Back, the closed menu). */
.bar.is-away:not(:has(:focus-visible)) { transform: translateY(-102%); }
.bar__logo { flex: none; display: grid; place-items: center start; min-width: var(--touch); min-height: var(--touch); }
.bar__mark {
  display: block;
  width: min(5.1rem, 26vw); /* (in very large text it leaves room for the word Menu) */
  aspect-ratio: 900 / 548;
  background: currentColor;
  mask: url('/images/logo/the-way.svg') 50% 50% / contain no-repeat;
}
.bar__links { display: none; gap: clamp(1rem, 2.2vw, 2.25rem); font-size: var(--t-ui-s); }
.bar__link { position: relative; display: grid; align-items: center; min-height: var(--touch); text-decoration: none; }
.bar__link::after {
  content: '';
  position: absolute;
  inset-inline: -0.2em -0.4em;
  bottom: 0.45rem;
  height: 0.4rem;
  background: var(--mark);
  mask: var(--brush-rule) 0 50% / 100% 100% no-repeat;
  transform: scaleX(0);
  transform-origin: 0 50%;
  transition: transform var(--dur-2) var(--ease-out);
}
.bar__link:hover::after, .bar__link[aria-current='page']::after { transform: none; }
.bar__menu {
  display: inline-flex;
  align-items: center;
  gap: 0.75em;
  min-width: 0; /* (very large reader font sizes: the word stays, its stroke gets shorter) */
  min-height: var(--touch);
  padding-inline: var(--s-2);
  margin-inline-end: calc(-1 * var(--s-2));
  font-size: var(--t-ui);
  font-weight: 600;
}
.bar__stroke { flex: 0 1 auto; width: 2.1rem; height: 0.5rem; background: var(--dawn); mask: var(--brush-rule) 0 50% / 100% 100% no-repeat; }
@media (min-width: 60rem) {
  .bar__links { display: flex; }
  .bar__menu:not(.bar__menu--close) { display: none; }
}

.menu {
  width: 100%;
  max-width: none;
  height: 100dvh;
  max-height: none;
  margin: 0;
  padding: 0 var(--gutter) var(--gutter);
  border: 0;
  background: var(--night);
  color: var(--light);
  overflow-y: auto;
  overscroll-behavior: contain;
}
.menu[open] { display: flex; flex-direction: column; }
.menu::backdrop { background: var(--night); }
.menu__top { flex: none; display: flex; align-items: center; justify-content: space-between; height: var(--nav-h); }
.menu__list { flex: 1; display: grid; align-content: center; gap: clamp(0.35rem, 1.5dvh, 1.1rem); list-style: none; padding: var(--s-5) 0; }
.menu__item { position: relative; display: inline-grid; min-height: var(--touch); align-items: center; text-decoration: none; }
.menu__name { font-size: var(--x-menu); }
.menu__item::after {
  content: '';
  position: absolute;
  inset-inline: -0.5rem;
  bottom: clamp(-0.75rem, -1dvh, -0.4rem);
  z-index: -1;
  height: clamp(0.6rem, 1.5dvh, 0.9rem);
  background: var(--dawn);
  mask: var(--brush-rule) 0 50% / 100% 100% no-repeat;
  transform: scaleX(0);
  transform-origin: 0 50%;
  transition: transform var(--dur-2) var(--ease-out);
}
.menu__item:hover::after, .menu__item[aria-current='page']::after { transform: none; }
.menu__foot :deep(.service-time__label) { display: block; }
@media (min-width: 40rem) { .menu__foot :deep(.service-time__label) { display: inline; } }
.menu__foot { flex: none; display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: var(--s-3) var(--s-6); color: var(--light-soft); font-size: var(--t-ui-s); }
/* Without JavaScript the menu cannot open: the links themselves stand in the bar. */
html:not([data-motion]) .bar__menu { display: none; }
html:not([data-motion]) .bar__links { display: flex; min-width: 0; overflow-x: auto; white-space: nowrap; }
.menu__foot a { display: inline-block; padding-block: 0.75em; }
@media (forced-colors: active) {
  .bar__mark { background: CanvasText; }
  .bar::before { background: Canvas; opacity: 1; }
  .bar__stroke, .bar__link::after, .menu__item::after { background: CanvasText; }
}
[data-motion='full'] .menu[open] { animation: menu-down 0.65s var(--ease-out); }
[data-motion='full'] .menu[open] li { animation: menu-item 0.85s calc(140ms + var(--i) * 55ms) var(--ease-out) backwards; }
@keyframes menu-down { from { clip-path: inset(0 0 100% 0); } to { clip-path: inset(0); } }
@keyframes menu-item { from { opacity: 0; transform: translateX(-3rem); } }
</style>

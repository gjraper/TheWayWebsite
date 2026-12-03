<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { site } from '@/content/site'
import { cssTimeMs } from '@/composables/pageCurl'

/**
 * "Opening the book": server-rendered over the title page and opened by pure CSS,
 * so it works before (and without) JavaScript. html.cover-seen (set by the inline
 * script in index.html) hides it on repeat visits this session. Spec: DESIGN.md §4.
 */
const skipped = ref(false)

function remember() {
  try { sessionStorage.setItem('tw-cover', '1') } catch { /* private mode */ }
}
function skip() {
  window.removeEventListener('keydown', onKey)
  skipped.value = true
  remember()
  document.documentElement.classList.add('cover-seen')
}
function onKey(e: KeyboardEvent) {
  if (e.key === 'Escape') skip()
}

onMounted(() => {
  remember()
  window.addEventListener('keydown', onKey)
  const css = getComputedStyle(document.documentElement)
  const total = cssTimeMs(css.getPropertyValue('--cover-hold'), 450) + cssTimeMs(css.getPropertyValue('--cover-duration'), 1100)
  window.setTimeout(() => {
    window.removeEventListener('keydown', onKey)
    document.documentElement.classList.add('cover-seen')
  }, total + 900)
})
</script>

<template>
  <div class="book-cover" :class="{ 'is-skipped': skipped }" aria-hidden="true" @click="skip">
    <div class="book-cover__board">
      <div class="book-cover__panel">
        <picture>
          <img src="/images/logo/the-way-gilt.png" alt="" width="672" height="413" class="book-cover__logo" />
        </picture>
        <p class="book-cover__sub">{{ site.name.replace('The Way ', '') }}</p>
      </div>
    </div>
  </div>
</template>

<style scoped>
.book-cover {
  position: fixed;
  inset: 0;
  z-index: 80;
  display: grid;
  place-items: center;
  perspective: 2400px;
  pointer-events: auto;
  animation: cover-done 0.01s linear calc(var(--cover-hold) + var(--cover-duration)) forwards;
}
.book-cover__board {
  width: 100%;
  height: 100%;
  display: grid;
  place-items: center;
  transform-origin: 0 50%;
  background:
    var(--leather-grain),
    radial-gradient(100% 80% at 50% 30%, var(--leather-light), var(--leather) 55%, var(--leather-deep));
  box-shadow: inset 0 0 0 clamp(0.6rem, 2vw, 1.4rem) var(--leather-deep), inset 0 0 0 calc(clamp(0.6rem, 2vw, 1.4rem) + 1px) var(--gilt);
  animation: cover-open var(--cover-duration) var(--ease-turn) var(--cover-hold) both;
  backface-visibility: hidden;
}
.book-cover__panel {
  display: grid;
  justify-items: center;
  gap: var(--space-s);
  padding: var(--space-xl) var(--space-l);
  border: 1px solid color-mix(in oklab, var(--gilt) 70%, transparent);
  outline: 1px solid color-mix(in oklab, var(--gilt) 35%, transparent);
  outline-offset: 6px;
}
.book-cover__logo { width: clamp(11rem, 32vw, 18rem); height: auto; filter: drop-shadow(0 1px 0 rgb(0 0 0 / 0.5)); }
.book-cover__sub {
  font-family: var(--font-ui);
  font-size: var(--step--2);
  letter-spacing: 0.32em;
  text-transform: uppercase;
  color: var(--gilt-light);
}
.is-skipped { display: none; }

@keyframes cover-open {
  0% { transform: rotateY(0); filter: brightness(1); }
  100% { transform: rotateY(-100deg); filter: brightness(0.45); }
}
@keyframes cover-done { to { visibility: hidden; pointer-events: none; } }

@media (prefers-reduced-motion: reduce) {
  .book-cover { display: none; }
}
</style>

<style>
/* Unscoped on purpose: hides the cover on repeat visits (class set in index.html). */
html.cover-seen .book-cover { display: none; }
</style>

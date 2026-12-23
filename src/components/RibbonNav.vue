<script setup lang="ts">
import { ref, watch } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import { chapters, chapterIndex } from '@/content/chapters'
import { site } from '@/content/site'

const dialog = ref<HTMLDialogElement | null>(null)
const open = ref(false)
const route = useRoute()

function show() {
  dialog.value?.showModal()
  open.value = true
}
function close() {
  dialog.value?.close()
}
function onClose() {
  open.value = false
}
function onBackdrop(e: MouseEvent) {
  if (e.target === dialog.value) close()
}

// Close the Contents when a page is chosen (the page then turns).
watch(() => route.path, () => { if (open.value) close() })
</script>

<template>
  <div class="ribbon-nav">
    <button
      type="button"
      class="ribbon"
      :aria-expanded="open"
      aria-controls="contents-dialog"
      aria-label="Open contents"
      @click="show"
    >
      <span class="ribbon__label" aria-hidden="true">Contents</span>
    </button>

    <dialog id="contents-dialog" ref="dialog" class="contents" aria-labelledby="contents-title" @close="onClose" @click="onBackdrop">
      <div class="contents__page">
        <p class="label">{{ site.name }}</p>
        <h2 id="contents-title" class="contents__title">Contents</h2>
        <ol class="contents__list">
          <li v-for="(c, i) in chapters" :key="c.id">
            <RouterLink
              :to="c.path"
              class="contents__item"
              :aria-current="chapterIndex(route.path) === i ? 'page' : undefined"
              @click="close"
            >
              <span class="contents__numeral">{{ c.numeral }}</span>
              <span class="contents__name">{{ c.id === 'home' ? 'Welcome' : c.title }}</span>
              <span class="contents__leader" aria-hidden="true" />
              <span class="contents__folio" aria-hidden="true">{{ i + 1 }}</span>
            </RouterLink>
          </li>
        </ol>
        <p class="contents__note">
          <em>{{ site.service.timeLabel }}</em> · {{ site.address.street }}, {{ site.address.city }}
        </p>
        <p class="contents__hint" aria-hidden="true">Tip: use ← → keys or swipe to turn pages</p>
        <button type="button" class="contents__close" @click="close">Close</button>
      </div>
    </dialog>
  </div>
</template>

<style scoped>
.ribbon-nav {
  position: fixed;
  top: 0;
  /* sits on the top edge of the sheet, clear of the folio numeral */
  right: max(var(--space-s), calc((100vw - var(--sheet-max)) / 2 + 9rem));
  z-index: 50;
}
.ribbon {
  position: relative;
  display: grid;
  place-items: start center;
  width: 2.6rem;
  height: 7.5rem;
  padding-top: 1.4rem;
  background:
    linear-gradient(90deg, rgb(0 0 0 / 0.18), transparent 30%, rgb(255 255 255 / 0.08) 50%, transparent 70%, rgb(0 0 0 / 0.22)),
    var(--ribbon);
  clip-path: polygon(0 0, 100% 0, 100% 100%, 50% calc(100% - 0.9rem), 0 100%);
  filter: drop-shadow(0 4px 6px rgb(0 0 0 / 0.35));
  transition: height 0.35s var(--ease-out), background-color 0.2s;
}
.ribbon:hover, .ribbon:focus-visible { height: 8.5rem; background-color: var(--ribbon-light); }
.ribbon:focus-visible { outline-offset: -4px; outline-color: var(--gilt-light); }
.ribbon__label {
  writing-mode: vertical-rl;
  font-family: var(--font-ui);
  font-size: 0.66rem;
  font-weight: 600;
  letter-spacing: 0.24em;
  text-transform: uppercase;
  color: var(--paper);
}
@media (max-width: 640px) {
  .ribbon-nav { right: var(--space-s); }
  .ribbon { height: 6.9rem; width: 2.3rem; padding-top: 0.8rem; }
  .ribbon:hover, .ribbon:focus-visible { height: 7.3rem; }
}

/* ---------- Contents (a page laid over the book) ---------- */
.contents {
  margin: auto;
  padding: 0;
  border: 0;
  background: transparent;
  width: min(34rem, calc(100vw - 2rem));
  max-height: calc(100dvh - 2rem);
  color: var(--ink);
}
.contents::backdrop {
  background: color-mix(in oklab, var(--leather-deep) 72%, transparent);
  backdrop-filter: blur(3px);
}
.contents[open] { animation: contents-in 0.45s var(--ease-out) both; }
.contents[open]::backdrop { animation: backdrop-in 0.3s ease both; }
@keyframes contents-in {
  from { opacity: 0; transform: perspective(1200px) rotateX(8deg) translateY(12px); }
  to { opacity: 1; transform: none; }
}
@keyframes backdrop-in { from { opacity: 0; } }

.contents__page {
  padding: var(--space-xl) var(--space-l) var(--space-l);
  background: var(--grain), var(--paper);
  box-shadow: var(--shadow-sheet);
  border-radius: var(--radius-sheet);
  text-align: center;
}
.contents__title {
  font-family: var(--font-display);
  font-weight: 600;
  font-size: var(--step-4);
  line-height: 1;
  margin-block: var(--space-2xs) var(--space-l);
}
.contents__list { list-style: none; padding: 0; text-align: start; display: grid; gap: var(--space-2xs); }
.contents__item {
  display: flex;
  align-items: baseline;
  gap: var(--space-s);
  padding: var(--space-2xs) 0;
  text-decoration: none;
  font-size: var(--step-1);
}
.contents__numeral {
  width: 2.2em;
  font-family: var(--font-display);
  color: var(--rubric);
  font-weight: 600;
}
.contents__name { font-family: var(--font-display); font-weight: 600; }
.contents__leader {
  flex: 1;
  border-bottom: 2px dotted var(--rule-strong);
  transform: translateY(-0.3em);
}
.contents__folio { font-variant-numeric: oldstyle-nums; color: var(--ink-muted); }
.contents__item[aria-current='page'] .contents__name { color: var(--rubric); }
.contents__item[aria-current='page'] .contents__name::after { content: ' ·  you are here'; font-family: var(--font-body); font-style: italic; font-weight: 400; font-size: 0.7em; color: var(--ink-muted); }
.contents__note { margin-block-start: var(--space-l); color: var(--ink-soft); font-size: var(--step--1); }
.contents__hint { margin-block-start: var(--space-2xs); font-family: var(--font-ui); font-size: var(--step--2); color: var(--ink-muted); }
@media (hover: none) { .contents__hint { display: none; } }
.contents__close {
  margin-block-start: var(--space-m);
  font-family: var(--font-ui);
  font-size: var(--step--2);
  font-weight: 600;
  letter-spacing: 0.16em;
  text-transform: uppercase;
  color: var(--rubric);
  padding: var(--space-2xs) var(--space-s);
  border: 1px solid color-mix(in oklab, var(--rubric) 40%, transparent);
}
.contents__close:hover { background: var(--rubric); color: var(--paper-bright); }
</style>

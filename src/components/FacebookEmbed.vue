<script setup lang="ts">
import { computed, nextTick, onMounted, ref } from 'vue'
import ExternalLink from './ExternalLink.vue'
import IconFacebook from './icons/IconFacebook.vue'

/**
 * Click-to-load facade for the Facebook Page Plugin. Nothing is requested from Facebook
 * until the reader presses the button (fast, private).
 * Without JavaScript only the plain link to the Facebook page is shown.
 * `credentialless`: Chrome and Edge would send along the cookies that Facebook set when the reader was
 * there before, and Facebook would recognize them. With it the frame starts without any. Safari and Firefox
 * do not know the word; they keep such cookies out by themselves.
 */
const props = defineProps<{
  /** The Facebook page to show (site.social.facebook). */
  pageUrl: string
  note: string
  button: string
  iframeTitle: string
  fallbackLabel: string
}>()

/** Facebook's plugin endpoint — code, not content. Width is capped at 500 by Facebook. */
const PLUGIN_BASE = 'https://www.facebook.com/plugins/page.php'
const WIDTH = 500
const HEIGHT = 640

const src = computed(() => {
  const q = [
    `href=${encodeURIComponent(props.pageUrl)}`,
    'tabs=timeline',
    'small_header=true',
    'adapt_container_width=true',
    `width=${WIDTH}`,
    `height=${HEIGHT}`,
  ].join('&')
  return `${PLUGIN_BASE}?${q}`
})

/** The button only appears once JS is running (a dead button would confuse no-JS readers). */
const ready = ref(false)
const loaded = ref(false)
const frame = ref<HTMLIFrameElement | null>(null)
onMounted(() => { ready.value = true })

/** Swap in the iframe and move focus to it (the button that had focus is gone). */
async function load() {
  loaded.value = true
  await nextTick()
  frame.value?.focus()
}
/** Only now is there something inside: with the focus given anew, Tab goes into the posts instead of past them. */
function settle() {
  const el = frame.value
  if (!el || document.activeElement !== el) return
  el.blur()
  el.focus({ preventScroll: true })
}
</script>

<template>
  <div class="fb-embed" :class="{ 'fb-embed--loaded': loaded }">
    <iframe
      v-if="loaded"
      ref="frame"
      class="fb-embed__frame"
      :src="src"
      :title="iframeTitle"
      :width="WIDTH"
      :height="HEIGHT"
      loading="lazy"
      allow="encrypted-media"
      @load="settle"
      credentialless
    />
    <div v-else class="fb-embed__facade">
      <p class="fb-embed__note">{{ note }}</p>
      <button v-if="ready" type="button" class="button fb-embed__button" @click="load"><IconFacebook /> {{ button }}</button>
    </div>
    <p class="fb-embed__fallback">
      <ExternalLink :href="pageUrl" class="link">{{ fallbackLabel }}</ExternalLink>
    </p>
  </div>
</template>

<style scoped>
/* A second screen, still switched off: same place and width as the posts that will light it. */
.fb-embed {
  width: 100%;
  max-width: var(--embed-facebook-max);
  background: var(--bg-raised);
  color: var(--fg);
}
@media (forced-colors: active) { .fb-embed { border: 1px solid; } }
.fb-embed__facade {
  position: relative;
  isolation: isolate;
  overflow: hidden;
  display: grid;
  align-content: end;
  justify-items: start;
  gap: var(--s-5);
  min-height: clamp(15rem, 24vw, 21rem);
  padding: clamp(1.5rem, 3vw, 2.5rem);
}
/* Reaching for the switch: a stroke of light across the glass. */
.fb-embed__facade::before {
  content: '';
  position: absolute;
  inset: 0;
  z-index: -1;
  background: var(--night-3);
  mask: var(--brush-sweep) 100% 50% / 300% 130% no-repeat;
  transition: mask-position var(--dur-3) var(--ease-out);
}
.fb-embed__facade:has(button:hover)::before,
.fb-embed__facade:has(button:focus-visible)::before { mask-position: 0 50%; }
.fb-embed__note { max-width: 26em; color: var(--fg-soft); text-wrap: pretty; }
.fb-embed__frame { display: block; width: 100%; border: 0; background: var(--morning-3); }
.fb-embed__fallback { padding: var(--s-4) clamp(1.5rem, 3vw, 2.5rem) var(--s-5); }
</style>

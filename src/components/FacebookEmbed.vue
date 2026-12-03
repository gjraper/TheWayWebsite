<script setup lang="ts">
import { computed, nextTick, onMounted, ref } from 'vue'
import ExternalLink from './ExternalLink.vue'
import IconFacebook from './icons/IconFacebook.vue'

/**
 * Click-to-load facade for the Facebook Page Plugin. Nothing is requested from Facebook
 * until the reader presses the button (fast, private, no third-party cookies by default).
 * Without JavaScript only the plain link to the Facebook page is shown.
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
    />
    <div v-else class="fb-embed__facade">
      <IconFacebook class="fb-embed__icon" />
      <p class="fb-embed__note">{{ note }}</p>
      <button v-if="ready" type="button" class="button button--ghost" @click="load">{{ button }}</button>
    </div>
    <p class="fb-embed__fallback">
      <ExternalLink :href="pageUrl" class="text-link">{{ fallbackLabel }}</ExternalLink>
    </p>
  </div>
</template>

<style scoped>
.fb-embed {
  display: grid;
  justify-items: center;
  gap: var(--space-s);
}
.fb-embed__facade {
  display: grid;
  justify-items: center;
  gap: var(--space-s);
  /* leave room for the outer gilt hairline (outline + offset) on full-bleed phones */
  width: calc(100% - var(--space-2xs));
  max-width: var(--embed-facebook-max);
  padding: var(--space-l) var(--space-m);
  text-align: center;
  background: var(--paper-bright);
  border: 1px solid var(--gilt);
  outline: 1px solid color-mix(in oklab, var(--gilt) 45%, transparent);
  outline-offset: 3px;
}
.fb-embed__icon { width: var(--step-3); height: var(--step-3); color: var(--rubric); }
.fb-embed__note {
  max-width: 40ch;
  font-style: italic;
  font-size: var(--step--1);
  color: var(--ink-soft);
}
.fb-embed__frame {
  display: block;
  width: 100%;
  max-width: var(--embed-facebook-max);
  border: 1px solid var(--rule);
  background: var(--paper-bright);
}
</style>

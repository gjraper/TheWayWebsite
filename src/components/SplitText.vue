<script setup lang="ts">
import { computed } from 'vue'

/**
 * A line of text whose words can move one by one (data-reveal="words", data-ink, .enter).
 * The words are split on the server, so nothing jumps, and the spaces stay real text: it copies and
 * translates like any sentence (the hidden copy below cannot be marked, or whoever copies would get everything twice). Read aloud, every word would be a stop of its own on a phone. So the pieces are silent and the
 * sentence is said whole: by the label of a heading (as="h2"), elsewhere by a hidden copy (only headings may have a label),
 * which search engines are asked not to quote: they would show the sentence twice.
 */
const props = withDefaults(defineProps<{ text: string; as?: string }>(), { as: 'span' })
const words = computed(() => props.text.split(/\s+/))
const heading = computed(() => /^h\d$/.test(props.as))
</script>

<template>
  <component :is="as" :aria-label="heading ? text : undefined"><span aria-hidden="true"><template v-for="(w, i) in words" :key="i"><span class="w"><span :style="{ '--i': i }">{{ w }}</span></span>{{ i < words.length - 1 ? ' ' : '' }}</template></span><span v-if="!heading" class="visually-hidden said" data-nosnippet>{{ text }}</span></component>
</template>

<style scoped>
.said { user-select: none; }
</style>

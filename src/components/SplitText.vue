<script setup lang="ts">
import { computed } from 'vue'

/**
 * A line of text whose words can move one by one (data-reveal="words", data-ink, .enter).
 * The words are split on the server, so nothing jumps, and the spaces stay real text: it reads,
 * copies and translates like any sentence.
 */
const props = withDefaults(defineProps<{ text: string; as?: string }>(), { as: 'span' })
const words = computed(() => props.text.split(/\s+/))
</script>

<template>
  <component :is="as"><template v-for="(w, i) in words" :key="i"><span class="w"><span :style="{ '--i': i }">{{ w }}</span></span>{{ i < words.length - 1 ? ' ' : '' }}</template></component>
</template>

<script setup lang="ts">
import { ui } from '@/content/ui'

defineProps<{ href: string }>()
/** With a no-break space: a plain one that stands first in an element is dropped (by Vue, or when the HTML is minified), and the words would run into the ones before them. */
const newTab = `\u00a0${ui.newTab}`
</script>

<template>
  <a :href="href" target="_blank" rel="noopener noreferrer"><slot /><span class="visually-hidden" data-nosnippet>{{ newTab }}</span></a>
</template>

<script setup lang="ts">
import { ui } from '@/content/ui'

defineProps<{ href: string }>()
</script>

<template>
  <a :href="href" target="_blank" rel="noopener noreferrer"><slot /><span class="visually-hidden"> {{ ui.newTab }}</span></a>
</template>

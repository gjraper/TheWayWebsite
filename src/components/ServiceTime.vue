<script setup lang="ts">
import { computed } from 'vue'
import { site } from '@/content/site'
import { ui } from '@/content/ui'
import { useNextService } from '@/composables/useNextService'

/** "In 6 days: Sunday, December 27". The server prints "Sundays at 9am"; the reader's clock fills in the rest. */
const { next, day, special, notice } = useNextService()
const words = computed(() => {
  const n = next.value
  if (!n) return site.service.timeLabel
  if (n.state === 'live') return ui.service.live
  if (n.state === 'today') return ui.service.today
  if (n.state !== 'days') return ui.service.tomorrow
  return `${ui.service.inDays.replace('{n}', String(n.days))}: ${day.value}, ${site.service.timeShort}`
})
</script>

<template>
  <span class="service-time"><span v-if="notice" class="service-time__off">{{ notice }} </span><span class="service-time__label">{{ ui.service.label }}</span> <span v-if="special"><span class="service-time__half">{{ special[0] }}</span> <span class="service-time__half">{{ special[1] }}</span></span><span v-else>{{ words }}</span></span>
</template>

<style scoped>
.service-time__label::after { content: '.'; }
.service-time__off { display: block; color: var(--fg); font-weight: 600; }
.service-time__label { color: var(--accent); margin-inline-end: 0.15em; }
.service-time__half { display: inline-block; }
</style>

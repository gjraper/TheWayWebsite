<script setup lang="ts">
import { computed } from 'vue'
import { ui } from '@/content/ui'
import { daysInMonth, makeDate, occurrences, parseDate, type ChurchEvent } from '@/lib/calendar'

/**
 * Phones only: what the dots of the month stand for: each event once, with its dates, and once
 * more, crossed out, with the dates that are called off.
 * Hidden from screen readers, which already hear the titles inside the table's days.
 */
const props = defineProps<{ year: number; month: number; events: readonly ChurchEvent[] }>()

const rows = computed(() => {
  const map = new Map<string, { key: string; event: ChurchEvent; off?: true; days: number[] }>()
  const last = makeDate(props.year, props.month, daysInMonth(props.year, props.month))
  for (const { event, date, cancelled: off } of occurrences(props.events, makeDate(props.year, props.month, 1), last)) {
    const key = `${event.id}${off ? ':off' : ''}`
    const row = map.get(key) ?? { key, event, off, days: [] }
    row.days.push(parseDate(date).day)
    map.set(key, row)
  }
  return [...map.values()]
})
</script>

<template>
  <ul class="month-key ui" aria-hidden="true">
    <li v-for="r in rows" :key="r.key" :class="{ 'is-off': r.off, 'is-draft': r.event.draft, 'is-red': !r.off && (r.event.category === 'worship' || r.event.category === 'special') }">
      <span class="month-key__dot" />
      <span v-if="r.off"><s>{{ r.event.title }}</s> <b>{{ ui.cancelled }}</b></span>
      <span v-else>{{ r.event.title }}</span>
      <component :is="r.off ? 's' : 'span'" class="month-key__days">{{ r.days.join(', ') }}</component>
    </li>
  </ul>
</template>

<style scoped>
.month-key { list-style: none; padding: 0; display: grid; gap: var(--s-2); }
.month-key li { display: grid; grid-template-columns: auto 1fr auto; gap: 0.6em; align-items: baseline; }
.month-key__dot { width: 0.5em; height: 0.5em; border-radius: 50%; background: currentColor; box-shadow: inset 0 0 0 1.5px currentColor; }
.is-draft .month-key__dot { background: none; }
.is-off .month-key__dot { border-radius: 0; box-shadow: none; background: var(--cross); }
.is-off s { color: var(--fg-soft); }
.is-off b { font-weight: 600; }
.is-red { color: var(--accent); }
.month-key__days { color: var(--fg-soft); }
@media (forced-colors: active) {
  li:not(.is-draft, .is-off) > .month-key__dot { background: CanvasText; }
  .is-draft .month-key__dot { outline: 1.5px solid; outline-offset: -1.5px; }
}
@media (min-width: 48rem) { .month-key { display: none; } }
</style>

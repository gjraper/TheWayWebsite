<script setup lang="ts">
import { computed } from 'vue'
import { monthGrid, occurrences, type ChurchEvent, type Occurrence } from '@/lib/calendar'

/**
 * A month set like a liturgical calendar: a real <table> (Sunday first, always 6 weeks so the
 * height never jumps), Sundays and special days printed in red, today ringed.
 * Desktop: event titles in the cells. Phones (< 640 px): a compact grid with a dot per event
 * (the titles stay in the cell for screen readers).
 * `data-motion="month"` is a hook for the lazy motion layer (src/motion), which finds the days
 * that have events by structure (a <td> with a <ul>); it changes nothing by itself.
 */
const props = defineProps<{
  year: number
  /** 1–12 */
  month: number
  /** YYYY-MM-DD */
  today: string
  events: readonly ChurchEvent[]
  /** Sunday first. */
  weekdays: { short: readonly string[]; long: readonly string[] }
  /** id of the visible month heading that names the table. */
  labelledby: string
}>()

const weeks = computed(() => monthGrid(props.year, props.month, 6))

const byDate = computed(() => {
  const days = weeks.value.flat()
  const map = new Map<string, Occurrence[]>()
  for (const o of occurrences(props.events, days[0]!.date, days.at(-1)!.date)) {
    const list = map.get(o.date)
    if (list) list.push(o)
    else map.set(o.date, [o])
  }
  return map
})

const isRedLetter = (date: string, weekday: number) =>
  weekday === 0 || (byDate.value.get(date) ?? []).some(o => o.event.category === 'special')
</script>

<template>
  <table class="month-grid" :aria-labelledby="labelledby" data-motion="month">
    <thead>
      <tr>
        <th v-for="(name, i) in weekdays.short" :key="i" scope="col" class="month-grid__weekday" :class="{ 'is-red': i === 0 }">
          <abbr :title="weekdays.long[i]">{{ name }}</abbr>
        </th>
      </tr>
    </thead>
    <tbody>
      <tr v-for="week in weeks" :key="week[0]!.date">
        <td
          v-for="d in week"
          :key="d.date"
          class="month-grid__day"
          :class="{
            'is-outside': !d.inMonth,
            'is-red': d.inMonth && isRedLetter(d.date, d.weekday),
            'is-today': d.date === today,
          }"
          :data-date="d.date"
          :aria-current="d.date === today ? 'date' : undefined"
        >
          <template v-if="d.inMonth">
            <span class="month-grid__num">{{ d.day }}</span>
            <ul v-if="byDate.get(d.date)" class="month-grid__events">
              <li
                v-for="o in byDate.get(d.date)"
                :key="o.event.id"
                class="month-grid__event"
                :class="o.event.category ? `month-grid__event--${o.event.category}` : undefined"
              >
                <span class="month-grid__dot" aria-hidden="true"></span>
                <span class="month-grid__title">{{ o.event.title }}</span>
              </li>
            </ul>
          </template>
          <span v-else class="month-grid__num" aria-hidden="true">{{ d.day }}</span>
        </td>
      </tr>
    </tbody>
  </table>
</template>

<style scoped>
.month-grid {
  width: 100%;
  table-layout: fixed;
  border-collapse: collapse;
  font-variant-numeric: lining-nums;
}

.month-grid__weekday {
  padding-block: var(--space-2xs);
  font-family: var(--font-ui);
  font-size: var(--step--2);
  font-weight: 500;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: var(--ink-muted);
  border-bottom: 1px solid var(--gilt);
}
.month-grid__weekday abbr { text-decoration: none; }
.month-grid__weekday.is-red { color: var(--rubric); }

.month-grid__day {
  height: calc(var(--space-2xl) * 1.25);
  padding: var(--space-3xs) var(--space-2xs);
  vertical-align: top;
  border: 1px solid var(--rule);
  border-top: 0;
}
.month-grid tr > .month-grid__day:first-child { border-inline-start: 0; }
.month-grid tr > .month-grid__day:last-child { border-inline-end: 0; }

.month-grid__num {
  display: inline-grid;
  place-items: center;
  min-width: 1.9em;
  aspect-ratio: 1;
  font-family: var(--font-display);
  font-weight: 600;
  font-size: var(--step-1);
  line-height: 1;
  color: var(--ink);
  border-radius: 50%;
}
.is-red .month-grid__num { color: var(--rubric); }
.is-outside .month-grid__num { color: var(--ink-muted); opacity: 0.45; font-weight: 500; }
.is-today .month-grid__num { box-shadow: inset 0 0 0 1px var(--rubric); }
.is-today { background: color-mix(in oklab, var(--paper-shade) 55%, transparent); }

.month-grid__events {
  list-style: none;
  margin: var(--space-3xs) 0 0;
  padding: 0;
  display: grid;
  gap: var(--space-3xs);
}
.month-grid__event {
  font-size: var(--step--1);
  line-height: 1.2;
  color: var(--ink-soft);
  overflow-wrap: anywhere;
  hyphens: auto;
}
.month-grid__event--worship,
.month-grid__event--special { color: var(--rubric); }
.month-grid__event--special { font-style: italic; }
.month-grid__dot { display: none; }

@media (max-width: 640px) {
  .month-grid__day {
    height: var(--space-xl);
    padding: var(--space-3xs) 0;
    text-align: center;
    border-inline: 0;
  }
  .month-grid__num { font-size: var(--step-0); }
  .month-grid__events {
    display: flex;
    justify-content: center;
    gap: var(--space-3xs);
    min-height: var(--space-2xs);
    margin-block-start: 0;
  }
  /* Titles stay readable by screen readers; sighted readers get a dot (and the Upcoming list). */
  .month-grid__title {
    position: absolute;
    width: 1px; height: 1px;
    margin: -1px;
    overflow: hidden;
    clip: rect(0 0 0 0);
    white-space: nowrap;
  }
  .month-grid__dot {
    display: block;
    width: calc(var(--space-3xs) * 1.5);
    aspect-ratio: 1;
    border-radius: 50%;
    background: currentColor;
  }
}
</style>

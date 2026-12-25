<script setup lang="ts">
import { computed } from 'vue'
import { formatTime, monthGrid, occurrences, type ChurchEvent, type Occurrence } from '@/lib/calendar'

/**
 * The month as a real <table> (Sunday first, always 6 weeks so the height never jumps). Sunday is
 * the spine: a wide first column of great red numerals, then an empty channel (--spine) where the
 * line runs down, then the rest of the week. Today carries a brush mark. An open dot = a draft, a
 * cross = called off (the title is crossed out as well, and the word stands beside it).
 * Desktop: titles and times in the days. Phones: a dot per event (the words stay for screen
 * readers; CalendarMonthKey says what the dots are).
 * `ripple`: the reader turned the month, so its days arrive in date order (CSS, full motion only).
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
  /** Word for an event that is not confirmed yet. */
  draftLabel: string
  /** Word for a date that was called off. */
  cancelledLabel: string
  ripple?: boolean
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
  weekday === 0 || (byDate.value.get(date) ?? []).some(o => o.event.category === 'special' && !o.cancelled)
</script>

<template>
  <table class="month-grid" :class="{ 'month-grid--ripple': ripple }" :aria-labelledby="labelledby">
    <colgroup><col class="month-grid__col--sun"><col class="month-grid__col--mon"><col span="5"></colgroup>
    <thead>
      <tr>
        <th v-for="(name, i) in weekdays.short" :key="i" scope="col" class="month-grid__weekday ui" :class="{ 'is-red': i === 0 }">
          <span aria-hidden="true">{{ name }}</span><span class="visually-hidden">{{ weekdays.long[i] }}</span>
        </th>
      </tr>
    </thead>
    <tbody :key="`${year}-${month}`">
      <tr v-for="(week, w) in weeks" :key="week[0]!.date" :class="{ 'is-spare': !week.some(d => d.inMonth) }">
        <td
          v-for="d in week"
          :key="d.date"
          class="month-grid__day"
          :class="{
            'is-outside': !d.inMonth,
            'is-red': d.inMonth && isRedLetter(d.date, d.weekday),
            'is-today': d.date === today,
          }"
          :style="{ '--i': w * 7 + d.weekday }"
          :data-date="d.date"
          :aria-current="d.date === today ? 'date' : undefined"
        >
          <div v-if="d.inMonth" class="month-grid__in">
            <span class="month-grid__num">{{ d.day }}</span>
            <ul v-if="byDate.get(d.date)" class="month-grid__events ui">
              <li
                v-for="o in byDate.get(d.date)"
                :key="o.event.id"
                class="month-grid__event"
                :class="[o.cancelled ? 'is-off' : { 'is-draft': o.event.draft }, o.event.category && !o.cancelled ? `month-grid__event--${o.event.category}` : undefined]"
              >
                <span class="month-grid__dot" aria-hidden="true"></span>
                <span class="month-grid__words">
                  <component :is="o.cancelled ? 's' : 'span'" class="month-grid__title">{{ o.event.title }}</component>
                  <span v-if="o.cancelled" class="month-grid__off">{{ ` ${cancelledLabel}` }}</span>
                  <span v-else-if="o.event.start && !o.event.allDay" class="month-grid__time">{{ ` ${formatTime(o.event.start)}` }}</span>
                  <span v-if="o.event.draft && !o.cancelled" class="visually-hidden"> ({{ draftLabel }})</span>
                </span>
              </li>
            </ul>
          </div>
          <span v-else class="month-grid__num" aria-hidden="true">{{ d.day }}</span>
        </td>
      </tr>
    </tbody>
  </table>
</template>

<style scoped>
/* Column widths come from the page (--sun, --spine, --week), which lines everything else up with them. */
.month-grid { width: 100%; table-layout: fixed; border-collapse: collapse; font-variant-numeric: lining-nums; }
.month-grid__col--sun { width: var(--sun); }
.month-grid__col--mon { width: var(--mon); }

.month-grid__weekday { padding: 0 0 var(--s-3); text-align: start; color: var(--fg-soft); }
.month-grid__weekday.is-red { color: var(--accent); }
.month-grid__weekday:nth-child(2), .month-grid__day:nth-child(2) { padding-inline-start: var(--spine); }

.month-grid__day { position: relative; height: var(--week); padding: 0; vertical-align: top; }
/* One rule a week, from the channel to the edge: Sunday stands free. */
.month-grid__day:not(:first-child)::before {
  content: '';
  position: absolute;
  inset: 0 0 auto;
  height: 1px;
  background: var(--rule);
}
.month-grid__day:nth-child(2)::before { left: var(--spine-in-mon); }

.month-grid__num {
  position: relative;
  isolation: isolate;
  display: inline-block;
  padding-block-start: 0.4em;
  font-family: var(--font-display);
  font-variation-settings: var(--flare);
  font-weight: 560;
  font-size: var(--t-l);
  line-height: 1;
  letter-spacing: -0.03em;
}
.month-grid__day:first-child .month-grid__num { padding: 0; font-size: var(--h-m); font-weight: 580; line-height: 0.84; }
.is-red .month-grid__num { color: var(--accent); }
.is-outside .month-grid__num { color: var(--fg-soft); font-weight: 300; }
@media (forced-colors: active) {
  .is-today .month-grid__num::after, .month-grid__event:not(.is-draft, .is-off) .month-grid__dot { background: CanvasText !important; }
  .is-draft .month-grid__dot { outline: 1.5px solid; outline-offset: -1.5px; }
}
/* A neighbour's Sunday is not a Sunday of this month: no great numeral. */
.month-grid__day:first-child.is-outside .month-grid__num { padding-block-start: 0.4em; font-size: var(--t-l); line-height: 1; }
/* A week with no day of this month keeps its place and says nothing. */
.is-spare { visibility: hidden; }
.is-today .month-grid__num::after {
  content: '';
  position: absolute;
  z-index: -1;
  inset: auto auto -0.26em -0.12em;
  width: 2.1em;
  height: 0.3em;
  background: var(--mark);
  mask: var(--brush-rule) 0 50% / 100% 100% no-repeat;
}

.month-grid__events { list-style: none; padding: 0; display: flex; flex-wrap: wrap; gap: 0.25rem; margin-block-start: 0.3rem; }
.month-grid__event { display: flex; }
.month-grid__dot { flex: none; width: 0.45rem; height: 0.45rem; border-radius: 50%; background: currentColor; box-shadow: inset 0 0 0 1.5px currentColor; }
.is-draft .month-grid__dot { background: none; }
.is-off .month-grid__dot { border-radius: 0; box-shadow: none; background: var(--cross); }
.is-off .month-grid__title { color: var(--fg-soft); }
.month-grid__event--worship, .month-grid__event--special { color: var(--accent); }

@media (max-width: 47.99rem) {
  /* seven days side by side, also in large reader font sizes */
  .month-grid__weekday { font-size: min(var(--t-s), 4.4vw); }
  .month-grid__num, .month-grid__day:first-child.is-outside .month-grid__num { font-size: min(var(--t-l), 6.5vw); }
  .month-grid__words {
    position: absolute;
    width: 1px; height: 1px;
    margin: -1px;
    overflow: hidden;
    clip: rect(0 0 0 0);
    white-space: nowrap;
  }
}

@media (min-width: 48rem) {
  .month-grid__day { padding-inline-end: var(--s-2); }
  .month-grid__day:last-child { padding-inline-end: 0; }
  .month-grid__day:last-child .month-grid__events { margin-inline-end: -1rem; } /* a long word may lean into the gutter */
  .month-grid__num { font-size: var(--h-s); }
  .month-grid__day:first-child .month-grid__num { font-size: var(--h-l); line-height: 0.76; }
  .month-grid__day:first-child.is-outside .month-grid__num { padding: 0; font-size: var(--h-s); }
  .month-grid__events { display: grid; gap: var(--s-2); margin-block-start: var(--s-2); padding-block-end: var(--s-2); }
  /* The dot is the first letter of the title: every line starts under the numeral. */
  .month-grid__event { display: block; line-height: 1.22; }
  .month-grid__dot { display: inline-block; margin-inline-end: 0.4em; vertical-align: 0.1em; }
  .month-grid__off { display: block; font-weight: 600; }
  .month-grid__time { display: block; color: var(--fg-soft); font-weight: 450; }
  /* Sunday: the words stand beside the numeral. */
  .month-grid__day:first-child .month-grid__in { display: flex; gap: var(--s-3); padding-block-start: var(--s-3); }
  .month-grid__day:first-child .month-grid__events { margin: 0; align-content: start; }
  .month-grid__day:first-child .month-grid__dot { display: none; }
  .month-grid__day:first-child > .month-grid__num { margin-block-start: var(--s-3); }
}
@media (min-width: 60rem) { .month-grid__day { padding-inline-end: var(--s-3); } }

[data-motion='full'] .month-grid--ripple .month-grid__day > * {
  animation: day-in 240ms calc(var(--i) * 5ms) var(--ease-out) backwards;
}
@keyframes day-in { from { opacity: 0; transform: translateY(0.9rem); } }
</style>

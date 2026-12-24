<script setup lang="ts">
/** What is coming, date by date, and every event. */
import { computed, onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import { addDays } from '../../../src/lib/calendar'
import { formatDate } from '../../../src/lib/dates'
import { toTitle } from '../form'
import { dateWords, datesOf, eventSentence, spanWords, type EventValue } from '../lib/words'
import { eventsNow, newEvent, openDoc, state, sundayEvent, tokens } from '../store'
import NewEvent from '../parts/NewEvent.vue'

const route = useRoute()
const weeks = ref(6)
openDoc('events')
const events = computed(() => [sundayEvent.value, ...eventsNow.value.events])
const months = computed(() => {
  const map = new Map<string, ReturnType<typeof datesOf>>()
  for (const o of datesOf(events.value, state.today, addDays(state.today, weeks.value * 7))) {
    const m = formatDate(o.date, { month: 'long', year: 'numeric' })
    map.set(m, [...(map.get(m) ?? []), o])
  }
  return [...map]
})
const sentence = (e: EventValue) => { const s = eventSentence({ ...e, title: '-' }, tokens.value).slice(3); return s && s[0]!.toUpperCase() + s.slice(1) }
const over = (e: EventValue) => !!e.date && (e.repeat ? !!e.until && e.until < state.today : e.date < state.today)
const current = computed(() => events.value.filter(e => !over(e)))
const past = computed(() => events.value.filter(over))

const said = ref('')
/** Call off one date, or put it back. It stays on the calendar, crossed out: nobody should stand before a locked door. */
function toggle(e: EventValue, date: string, off: boolean) {
  const target = e.id === 'sunday-worship' ? eventsNow.value.sunday : eventsNow.value.events.find(x => x.id === e.id)!
  if (e.repeat) {
    const dates = (target.exceptions ?? []).filter(d => d !== date)
    if (!off) dates.push(date)
    if (dates.length) target.exceptions = dates.sort()
    else delete target.exceptions
  } else if (off) delete (target as EventValue).cancelled
  else (target as EventValue).cancelled = true
  said.value = `${e.title}, ${dateWords(date)}, is ${off ? 'on again' : 'cancelled'}.`
}

/** Just added on the form. */
const added = computed(() => eventsNow.value.events.find(e => e.id === route.query.added))
onMounted(() => { if (added.value) said.value = `${added.value.title} is on the calendar.` })
</script>

<template>
  <p class="back"><RouterLink to="/">Back to the start</RouterLink></p>
  <h1 tabindex="-1">Calendar</h1>
  <p class="lead">Press an event to change it. “Cancel” calls off that one date. On the website it stays on the calendar, crossed out, with the word “Cancelled”. <a v-if="state.siteUrl" :href="`${state.siteUrl}/calendar`" target="_blank" rel="noopener">See it on the site<span class="visually-hidden"> (opens a new tab)</span></a></p>
  <p v-if="added" class="added"><strong>{{ added.title }}</strong> is on the calendar: {{ dateWords(added.date) }}. Visitors see it once you publish.</p>
  <NewEvent @gone="toTitle" />
  <p v-if="!newEvent"><RouterLink to="/calendar/new" class="button">Add an event</RouterLink></p>

  <div class="calendar">
    <section aria-labelledby="coming">
      <h2 id="coming">Coming up</h2>
      <p class="visually-hidden" role="status">{{ said }}</p>
      <template v-for="[month, list] in months" :key="month">
        <h3>{{ month }}</h3>
        <ul class="coming">
          <li v-for="o in list" :key="o.event.id + o.date" :class="{ off: o.off }">
            <p class="coming__date"><span aria-hidden="true">{{ formatDate(o.date, { weekday: 'short' }) }} {{ Number(o.date.slice(8)) }}</span><span class="visually-hidden">{{ dateWords(o.date) }}</span></p>
            <p class="coming__what"><RouterLink :to="`/calendar/${o.event.id}`">{{ o.event.title }}</RouterLink> <span class="coming__time">{{ o.off ? 'Cancelled' : spanWords(o.event.start, o.event.end) || 'All day' }}</span> <span v-if="o.event.draft && !o.off" class="coming__maybe">not confirmed yet</span></p>
            <button v-if="!(o.event.repeat && o.event.cancelled)" type="button" class="link" :aria-label="`${o.off ? 'Put back' : 'Cancel'} ${o.event.title}, ${dateWords(o.date)}`" @click="toggle(o.event, o.date, o.off)">{{ o.off ? 'Put it back' : 'Cancel' }}</button>
          </li>
        </ul>
      </template>
      <button v-if="weeks < 52" type="button" class="link" @click="weeks += 8">Show later dates</button>
    </section>

    <section aria-labelledby="events">
      <h2 id="events">All events</h2>
      <ul class="rows">
        <li v-for="e in current" :key="e.id"><RouterLink :to="`/calendar/${e.id}`" class="row"><span class="row__name">{{ e.title || 'An event without a name' }}</span><span class="row__more">{{ sentence(e) }}</span><span v-if="e.cancelled" class="mark">Cancelled</span><span v-else-if="e.draft" class="mark">Not confirmed yet</span></RouterLink></li>
      </ul>
      <details v-if="past.length">
        <summary>Past events ({{ past.length }})</summary>
        <ul class="rows"><li v-for="e in past" :key="e.id"><RouterLink :to="`/calendar/${e.id}`" class="row"><span class="row__name">{{ e.title }}</span><span class="row__more">{{ dateWords(e.date) }}</span></RouterLink></li></ul>
      </details>
    </section>
  </div>
</template>

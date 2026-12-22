<script setup lang="ts">
/** One event: a new one, an existing one, or Sunday Worship. */
import { computed, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { checkDoc, isDate, type Field } from '../../../src/content/schema'
import { formatDate } from '../../../src/lib/dates'
import { tidy } from '../lib/change'
import { eventSentence, repeatFor, type EventValue } from '../lib/words'
import { goTo, provideForm, type Hint } from '../form'
import { addEvent, ask, docOf, newEvent, newEventProblems, openDoc, questions, startEvent, state, sundayEvent, throwAwayEvent, tokens } from '../store'
import Fields from '../parts/Fields.vue'
import QuestionNote from '../parts/QuestionNote.vue'

const { id } = defineProps<{ id: string }>()
const route = useRoute(), router = useRouter()
const doc = docOf('events')!, entry = openDoc('events')
const [sundayGroup, eventList] = doc.fields as [Extract<Field, { type: 'group' }>, Extract<Field, { type: 'list' }>]
const isNew = id === 'new', isSunday = id === 'sunday-worship'

const begun = isNew && !!newEvent.value
if (isNew) startEvent()
/** By name, every time: somebody else can add or remove an event while this one is open. */
const index = computed(() => (isNew || isSunday ? -1 : entry.value.events.findIndex((e: EventValue) => e.id === id)))
watch(index, i => { if (!isNew && !isSunday && i < 0 && route.path === `/calendar/${id}`) router.replace('/calendar') }, { immediate: true })
watch(() => state.renamed[id], to => { if (to && route.path === `/calendar/${id}`) router.replace(`/calendar/${to}`) })
const at = computed(() => (isSunday ? ['sunday'] : isNew ? ['new'] : ['events', String(index.value)]))
const value = computed(() => (isSunday ? entry.value.sunday : isNew ? state.kept.event : entry.value.events[index.value]))
const event = computed<EventValue>(() => (isSunday ? sundayEvent.value : value.value))

/** Fields that only make sense for an event that repeats come and go with it. */
const fields = computed(() => {
  if (isSunday) return sundayGroup.fields
  const no = ['id', ...(event.value?.repeat ? [] : ['until', 'exceptions']), ...(isNew ? ['cancelled'] : [])]
  return eventList.fields.filter(f => !no.includes(f.key))
    // The rest of that help is about the dates of an event that repeats.
    .map(f => (f.key === 'cancelled' && !event.value?.repeat ? { ...f, help: f.help!.split(' To call off')[0] } : f))
})
watch(() => event.value?.date, d => { if (!isSunday && value.value) { const r = repeatFor(d!, value.value.repeat); if (r) value.value.repeat = r } })
watch(() => event.value?.repeat, r => { if (!isSunday && value.value && !r) { delete value.value.until; delete value.value.exceptions } })

const problems = computed(() => (isNew ? newEventProblems.value : checkDoc('events', tidy(doc.fields, entry.value)).filter(p => at.value.every((k, i) => p.at[i] === k))))

/** A single day that is over is most likely the wrong year: the January events are written down in December. */
const passed = computed<Hint | undefined>(() => {
  const d = event.value?.date, there = (entry.from.events as EventValue[]).find(e => e.id === id)?.date
  if (isSunday || !isDate(d) || d >= state.today || d === there || event.value.repeat) return
  const next = [0, 1, 2, 3, 4].map(n => `${Number(state.today.slice(0, 4)) + n}${d.slice(4)}`).find(x => isDate(x) && x >= state.today)!
  return {
    text: `This day has already passed. Did you mean ${formatDate(next, { month: 'long', day: 'numeric', year: 'numeric' })}?`, button: 'Yes, change it',
    act: () => { value.value.date = next; goTo([...at.value, 'date']) },
  }
})
const form = provideForm('events', problems, String(route.query.at ?? ''), spot => (spot.at(-1) === 'date' && spot.length === at.value.length + 1 ? passed.value : undefined))
form.showAll.value = !!route.query.fix
const asked = computed(() => questions.value.filter(q => q.doc.id === 'events' && q.at?.join('.') === at.value.join('.')))

function done() {
  if (problems.value.length) { form.showAll.value = true; goTo(problems.value[0]!.at); return }
  const added = isNew && addEvent()
  router.push(added ? `/calendar?added=${added.id}` : '/calendar')
}
async function remove() {
  if (isNew) { if (await throwAwayEvent()) router.push('/calendar'); return }
  const yes = await ask({
    title: `Take “${event.value.title}” off the calendar?`,
    text: `${event.value.repeat ? 'Every date of it disappears' : 'It disappears'}, as if it had never been there, and nobody is told. That is right for a mistake. If people may be counting on it, press “Cancel” on the calendar instead: then they see it crossed out.`,
    options: [{ label: 'Yes, take it off', value: 'yes', strong: true }],
  })
  if (!yes) return
  await router.push('/calendar')
  entry.value.events.splice(entry.value.events.findIndex((e: EventValue) => e.id === id), 1)
}
</script>

<template>
  <div v-if="event">
    <p class="back"><RouterLink to="/calendar">Back to the calendar</RouterLink></p>
    <h1 tabindex="-1">{{ isNew ? 'Add an event' : event.title || 'An event without a name' }}</h1>
    <p v-if="isSunday" class="lead">Every Sunday. The time and the place come from <RouterLink to="/page/church">Service time and address</RouterLink>.</p>
    <p v-if="begun" class="note">You began this one earlier. Finish it, or throw it away at the bottom to begin another.</p>
    <QuestionNote v-for="q in asked" :key="q.key" :asked="q" />

    <form novalidate class="event" @submit.prevent="done">
      <Fields :fields="fields" :value="value" :at="at" />
      <p v-if="event.title && event.date" class="sentence"><span class="sentence__name">In words</span> {{ eventSentence(event, tokens) }}</p>
      <div class="end">
        <p v-if="form.showAll.value && problems.length" class="problem" role="alert">Something is still missing. It is marked in red.</p>
        <p class="end__do"><button class="button">{{ isNew ? 'Add it to the calendar' : 'Done' }}</button><button v-if="isNew" type="button" class="link" @click="remove">Throw this away</button></p>
        <p class="help">What you write is kept as you type. It is on the website once you publish.</p>
        <p v-if="!isNew && !isSunday" class="help">Made by mistake? <button type="button" class="link" @click="remove">Take it off the calendar altogether</button></p>
      </div>
    </form>
  </div>
</template>

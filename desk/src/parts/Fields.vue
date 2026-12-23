<script setup lang="ts">
/** The form for a group of fields, made from the rulebook. It writes into `value`. */
import { computed, reactive } from 'vue'
import type { Field } from '../../../src/content/schema'
import { isLink, isTime } from '../../../src/content/schema'
import { addDays, todayIn } from '../../../src/lib/calendar'
import type { Value } from '../lib/change'
import { endAfter, lasts, lengthWords } from '../lib/span'
import { dateWords, datesOf, repeatOptions, sameRepeat, timeWords, tokensIn, type EventValue } from '../lib/words'
import { fieldId, useForm } from '../form'
import { tokens } from '../store'
import DatesField from './DatesField.vue'
import ListField from './ListField.vue'
import PictureField from './PictureField.vue'
import QuestionNote from './QuestionNote.vue'

const { fields, value, at = [], level = 2 } = defineProps<{ fields: Field[]; value: Value; at?: string[]; level?: number }>()
const form = useForm()
const here = (f: Field) => [...at, f.key]
const id = (f: Field) => fieldId(here(f))
const big = (f: Field) => f.type === 'group' || f.type === 'list' || f.type === 'texts'

function write(f: Field, text: string) {
  // These are single paragraphs: a line break pasted along with a text becomes a space.
  const v = f.type === 'long' || f.type === 'text' ? text.replace(/\s*\n\s*/g, ' ') : text
  const length = lasts(value.start, value.end)
  if (!v && f.optional) delete value[f.key]
  else value[f.key] = v
  if (f.type !== 'time') return
  if (f.key === 'end') Object.assign(moved, { byHand: true, say: '' })
  if (f.key === 'start') moveEnd(length)
}

/** A new start takes the end along, or “the service is now at 11” makes it half an hour long. */
const moved = reactive({ length: 0, from: '', byHand: false, say: '' })
function moveEnd(length?: number) {
  const end = fields.find(f => f.type === 'time' && f.key === 'end')
  // While a time is typed it is a wrong one now and then, so it always goes by the length from before.
  if (!moved.length && length) Object.assign(moved, { length, from: value.end })
  if (!end || moved.byHand || !moved.length || !isTime(value.start)) return
  const to = endAfter(value.start, moved.length)
  if (to || !end.optional) value.end = to ?? ''
  else delete value.end
  moved.say = to === moved.from ? '' : to
    ? `“${end.label}” moved along to ${timeWords(to)}, so it still takes ${lengthWords(moved.length)}. Change it if that is not right.`
    : `It would now go on past midnight. Please choose when it ends${end.optional ? ', or leave that empty' : ''}.`
}
const takes = computed(() => moved.say || (lasts(value.start, value.end) ? `It takes ${lengthWords(lasts(value.start, value.end)!)}.` : ''))
function left(f: Field) {
  let v = value[f.key]
  if (typeof v === 'string') {
    v = v.trim()
    if (f.type === 'url' && v) v = /^https?:\/\//i.test(v) ? v.replace(/^http:/i, 'https:') : `https://${v}`
    if (v !== value[f.key]) write(f, v)
  }
  if (f.key === 'start' && lasts(value.start, value.end)) moved.length = 0 // the next change begins from these
  form.leave(here(f))
}

/** Only worth saying when it is getting close. */
function room(f: Field): string {
  const max = 'max' in f ? f.max : undefined, n = max ? max - String(value[f.key] ?? '').length : Infinity
  return n < 0 ? `${-n} characters too long` : max! >= 60 && n <= max! * 0.12 ? `Room for ${n} more characters` : ''
}
/** A place is nearly always the church itself: a choice, so nobody has to know about {address}. */
const isPlace = (f: Field) => f.type === 'text' && f.tokens && (f.key === 'location' || f.key === 'address')
const CHURCH = '{address}'
/** A longer line in a field of one line cannot be read on a phone. It grows instead. */
const grows = (f: Field) => f.type === 'long' || (f.type === 'text' && (f.max ?? 120) >= 60)
const used = (f: Field) => (f.tokens && typeof value[f.key] === 'string' ? tokensIn(value[f.key]) : [])
const notes = (f: Field) => [f.help && `${id(f)}-help`, used(f).length && `${id(f)}-tokens`, room(f) && `${id(f)}-room`, form.hint(here(f)) && `${id(f)}-hint`, form.problem(here(f)) && `${id(f)}-problem`].filter(Boolean).join(' ') || undefined

/** The coming dates of the event these fields belong to, to choose a date to skip from. */
const coming = computed(() => {
  const e: EventValue = at[0] === 'sunday' ? { id: 'sunday', title: '', date: '2026-12-06', repeat: { freq: 'weekly' } } : { ...value, until: value.until || undefined }
  const today = todayIn()
  return e.date && e.repeat ? datesOf([e], today, addDays(today, 400)).map(o => o.date).slice(0, 40) : []
})
const repeats = computed(() => repeatOptions(value.date ?? '', value.repeat))
</script>

<template>
  <div class="fields">
    <template v-for="f in fields" :key="f.key">
    <div :id="big(f) || f.type === 'image' || f.type === 'dates' || f.type === 'repeat' ? id(f) : undefined" class="field" :class="[`field--${f.type}`, { 'field--wrong': form.problem(here(f)) }]">
      <!-- A part of the page -->
      <section v-if="f.type === 'group'" class="part" :aria-labelledby="`${id(f)}-name`">
        <component :is="`h${level}`" :id="`${id(f)}-name`" class="part__name">{{ f.label }}</component>
        <p v-if="f.help" class="help">{{ f.help }}</p>
        <p v-if="f.care" class="care">{{ f.care }}</p>
        <QuestionNote v-for="q in form.asked(here(f))" :key="q.key" :asked="q" />
        <Fields :fields="f.fields" :value="value[f.key]" :at="here(f)" :level="level + 1" />
      </section>

      <ListField v-else-if="f.type === 'list' || f.type === 'texts'" :field="f" :items="value[f.key]" :at="here(f)" :level="level" />

      <template v-else-if="f.type === 'switch'">
        <label class="tick">
          <input :id="id(f)" type="checkbox" :checked="!!value[f.key]" :aria-describedby="notes(f)" @change="($event.target as HTMLInputElement).checked ? (value[f.key] = true) : delete value[f.key]">
          <span>{{ f.label }}</span>
        </label>
        <p v-if="f.help" :id="`${id(f)}-help`" class="help">{{ f.help }}</p>
      </template>

      <fieldset v-else-if="f.type === 'repeat'">
        <legend>{{ f.label }}</legend>
        <label v-for="o in repeats" :key="o.label" class="tick">
          <input type="radio" :name="id(f)" :checked="sameRepeat(value[f.key], o.value)" @change="o.value ? (value[f.key] = o.value) : delete value[f.key]">
          <span>{{ o.label }}</span>
        </label>
        <p v-if="!value.date" class="help">Choose the date first. Then you can choose how it repeats.</p>
      </fieldset>

      <fieldset v-else-if="isPlace(f)" :id="`${id(f)}-place`">
        <legend>{{ f.label }}</legend>
        <label class="tick"><input type="radio" :name="id(f)" :checked="value[f.key] === CHURCH" @change="write(f, CHURCH)"><span>At the church: {{ tokens.address }}</span></label>
        <label class="tick"><input type="radio" :name="id(f)" :checked="value[f.key] !== CHURCH" @change="write(f, '')"><span>Somewhere else</span></label>
        <template v-if="value[f.key] !== CHURCH">
          <label :for="id(f)" class="visually-hidden">{{ f.label }}</label>
          <textarea :id="id(f)" v-grow rows="1" :value="value[f.key]" placeholder="Name or address of the place" :aria-describedby="notes(f)" :aria-invalid="!!form.problem(here(f))" @input="write(f, ($event.target as HTMLTextAreaElement).value)" @keydown.enter.prevent @blur="left(f)" />
        </template>
      </fieldset>

      <DatesField v-else-if="f.type === 'dates'" :label="f.label" :help="f.help" :value="value" :name="f.key" :coming="coming" />
      <PictureField v-else-if="f.type === 'image'" :field="f" :value="value" :at="here(f)" />

      <template v-else>
        <label :for="id(f)">{{ f.label }}<span v-if="f.optional" class="maybe"> (optional)</span></label>
        <p v-if="f.help" :id="`${id(f)}-help`" class="help">{{ f.help }}</p>
        <p v-if="f.care" class="care">{{ f.care }}</p>
        <QuestionNote v-for="q in form.asked(here(f))" :key="q.key" :asked="q" />

        <select v-if="f.type === 'choice'" :id="id(f)" v-model="value[f.key]" :aria-describedby="notes(f)">
          <option v-for="o in f.options" :key="o.value" :value="o.value">{{ o.label }}</option>
        </select>
        <textarea
          v-else-if="grows(f)" :id="id(f)" v-grow :value="value[f.key]" :rows="f.type === 'long' ? 2 : 1" :aria-describedby="notes(f)" :aria-invalid="!!form.problem(here(f))"
          @input="write(f, ($event.target as HTMLTextAreaElement).value)" @keydown.enter.prevent @blur="left(f)"
        />
        <input
          v-else :id="id(f)" :type="f.type === 'date' || f.type === 'time' || f.type === 'url' ? f.type : 'text'" :value="value[f.key]" :aria-describedby="notes(f)" :aria-invalid="!!form.problem(here(f))"
          :autocapitalize="f.type === 'url' ? 'off' : undefined" @input="write(f, ($event.target as HTMLInputElement).value)" @keydown.enter.prevent @blur="left(f)"
        >

        <p v-if="f.type === 'date' && value[f.key]" class="said">{{ dateWords(value[f.key]) }}</p>
        <p v-if="form.hint(here(f))" :id="`${id(f)}-hint`" class="hint"><span>{{ form.hint(here(f))!.text }}</span><button type="button" class="link" @click="form.hint(here(f))!.act()">{{ form.hint(here(f))!.button }}</button></p>
        <p v-if="f.type === 'url' && isLink(value[f.key], f.hosts)" class="said"><a :href="value[f.key]" target="_blank" rel="noopener noreferrer">Try this link<span class="visually-hidden"> (opens a new tab)</span></a></p>
        <p v-if="used(f).length" :id="`${id(f)}-tokens`" class="said">
          <template v-for="t in used(f)" :key="t"><span class="token">{{ '{' + t + '}' }}</span> is filled in for you: visitors see “{{ tokens[t] }}”. </template>
        </p>
        <p v-if="room(f)" :id="`${id(f)}-room`" class="help">{{ room(f) }}</p>
      </template>

      <p v-if="form.problem(here(f))" :id="`${id(f)}-problem`" class="problem">{{ form.problem(here(f)) }}</p>
    </div>
    <p v-if="f.type === 'time' && f.key === 'end'" role="status" :class="takes ? 'said takes' : 'visually-hidden'">{{ takes }}</p>
    </template>
  </div>
</template>

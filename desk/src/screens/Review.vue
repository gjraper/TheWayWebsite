<script setup lang="ts">
/** Every change in words, and the one button that puts them on the website. */
import { computed, nextTick, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { Refused } from '../api'
import { toTitle } from '../form'
import { get, type Change, type Choice } from '../lib/change'
import { newOrder } from '../lib/lists'
import { lasts, lengthWords } from '../lib/span'
import { addEvent, answer, answers, ask, beside, bundles, drop, dropChange, fieldAt, keepAsNew, linkTo, nameAt, newer, ownTimes, pencilled, publish, settle, state, waiting, type Bundle } from '../store'
import { repeatWords, spanWords, whenWords } from '../lib/words'
import Marked from '../parts/Marked.vue'
import NewEvent from '../parts/NewEvent.vue'

const router = useRouter()
const busy = ref(false), wrong = ref('')
const alert = ref<HTMLElement>()
const press = state.local ? 'Save to this computer' : 'Publish to the website'
/** A new event that has everything goes along: whoever filled it in expects it to be published. */
const added = addEvent()

/** Both of us changed the same words: one choice for each. */
const mixed = computed(() => bundles.value.filter(b => b.gone || b.clashes?.length))
const plain = computed(() => bundles.value.filter(b => !mixed.value.includes(b)))
const going = computed(() => plain.value.filter(b => !b.entry.later))
const broken = computed(() => going.value.filter(b => b.problems.length))
const choices = reactive<Record<string, Choice>>({})
const nameOf = (b: Bundle, id: string) => `${b.kind}/${b.key}/${id}`
const chosen = (b: Bundle) => b.clashes!.every(c => choices[nameOf(b, c.id)])
function agree(b: Bundle) {
  settle(b, Object.fromEntries(b.clashes!.map(c => [c.id, choices[nameOf(b, c.id)]!])))
  focusTitle()
}
/** After a decision: the message above was about that, so it goes. */
const focusTitle = () => { wrong.value = ''; return toTitle() }

async function leaveOut(b: Bundle, c: Change) {
  if (c.kind === 'added' && !await ask({ title: 'Leave this out?', text: 'What you wrote here is thrown away. It was never published, so nobody else has a copy of it.', options: [{ label: 'Yes, throw it away', value: 'yes', strong: true }] })) return
  dropChange(b, c)
  focusTitle()
}
/** “Sundays, 11am to 12:30pm (an hour and a half)”, under the last change to a start or an end. */
function hours(b: Bundle, c: Change): string {
  const at = c.at.slice(0, -1).join('.'), times = b.changes.filter(x => ['start', 'end'].includes(x.at.at(-1)!) && x.at.slice(0, -1).join('.') === at)
  if (!times.length || times.at(-1) !== c) return ''
  const e = get(b.value, c.at.slice(0, -1)), n = lasts(e.start, e.end)
  return `${b.key === 'church' ? 'Sundays' : `${e.title}, ${repeatWords(e.repeat, e.date)}`}, ${spanWords(e.start, e.end) || 'all day'}${n ? ` (${lengthWords(n)})` : ''}`
}
/** A new event without a time: perhaps it is not finished. */
const noTime = (b: Bundle, c: Change) => b.key === 'events' && c.kind === 'added' && !get(b.value, c.at)?.start
/** The new order of a list, one per line. */
const orderOf = (b: Bundle, c: Change) => newOrder(fieldAt(b, c.at) as Parameters<typeof newOrder>[0], get(b.entry.from, c.at), get(b.value, c.at))

const fixLink = (b: Bundle, at: string[]) => { const l = linkTo(b, at); return `${l}${l.includes('?') ? '&' : '?'}fix=1` }
const count = (n: number, one: string, many = `${one}s`) => (n === 1 ? `One ${one}` : `${n} ${many}`)
const can = computed(() => !busy.value && !mixed.value.length && !broken.value.length && (going.value.length > 0 || answers.value.some(q => !bundles.value.some(b => b.entry.later && b.key === q.doc.id))))

async function send() {
  busy.value = true
  wrong.value = ''
  try {
    await publish()
    scrollTo({ top: 0 })
    if (!bundles.value.length) await router.push('/')
    else focusTitle()
  } catch (e) {
    const r = e as Refused
    wrong.value = r.status === 409 ? (mixed.value.length ? 'Someone else changed the same words while you were working. Please choose which version to keep.' : `The website changed while you were working. Your changes still fit, so please press “${press}” once more.`) : r.message
    await nextTick()
    alert.value?.focus()
  }
  busy.value = false
}
</script>

<template>
  <p class="back"><RouterLink to="/">Back to the start</RouterLink></p>
  <h1 tabindex="-1">Your changes</h1>
  <p v-if="wrong" ref="alert" class="problem problem--big" role="alert" tabindex="-1">{{ wrong }}</p>

  <p v-if="!waiting" class="lead">There is nothing to publish. The website shows everything you have done.</p>
  <p v-else-if="!mixed.length" class="lead">Read them once more. Nothing is {{ state.local ? 'saved' : 'on the website' }} until you press “{{ press }}” at the bottom.</p>
  <p v-if="added && bundles.some(b => b.key === 'events')" class="note">You had filled in <strong>{{ added.title }}</strong> and not added it yet. It is on this list now. If it is not finished, press “Read it, or change it”.</p>
  <NewEvent @gone="focusTitle" />

  <section v-for="b in mixed" :key="b.kind + b.key" class="mixed" :aria-label="`Two versions of ${b.title}`">
    <h2>{{ b.title }}</h2>
    <template v-if="b.gone">
      <p>Someone took this post down while you were changing it.</p>
      <p class="asked__do"><button type="button" class="button" @click="keepAsNew(b); focusTitle()">Publish mine again</button><button type="button" class="link" @click="drop(b); focusTitle()">Leave it down</button></p>
    </template>
    <template v-else>
      <p>{{ newer(b) ? `${newer(b)!.who} published a newer version ${whenWords(newer(b)!.when)}, while you were working.` : 'Someone published a newer version while you were working.' }} Where you both changed the same words, please choose. Everything else is kept from both of you.</p>
      <fieldset v-for="c in b.clashes" :key="c.id">
        <legend>{{ [c.where, c.label].filter(Boolean).join(' · ') }}</legend>
        <label v-for="[who, name, words] in ([['mine', 'Yours', c.mine], ['theirs', 'Theirs, the newer one', c.theirs]] as const)" :key="who" class="tick version">
          <input v-model="choices[nameOf(b, c.id)]" type="radio" :name="nameOf(b, c.id)" :value="who"><span><strong>{{ name }}</strong><span class="version__words">{{ words || 'Empty' }}</span></span>
        </label>
      </fieldset>
      <p><button type="button" class="button" :disabled="!chosen(b)" @click="agree(b)">Keep what I chose</button></p>
    </template>
  </section>

  <section v-for="b in plain" :key="b.kind + b.key" class="bundle" :class="{ 'bundle--later': b.entry.later }">
    <h2>{{ b.title }}</h2>
    <div v-if="b.problems.length && !b.entry.later" class="problem">
      <p>Before this can be published:</p>
      <ul><li v-for="p in b.problems.slice(0, 6)" :key="p.at.join('.')"><RouterLink :to="fixLink(b, p.at)">{{ nameAt(b, p.at) }}: {{ p.message }}</RouterLink></li></ul>
    </div>
    <ul class="changes">
      <li v-for="(c, i) in b.changes" :key="c.at.join('.') + c.kind + i">
        <h3>{{ [c.where, !c.say && c.label].filter(Boolean).join(' · ') }}</h3>
        <p v-if="c.say" class="changes__say">{{ c.say }}</p>
        <ol v-else-if="c.kind === 'order'" class="order">
          <li v-for="(o, n) in orderOf(b, c)" :key="n"><span>{{ o.name }}</span> <span v-if="o.moved" class="mark">Moved</span></li>
        </ol>
        <Marked v-else :before="c.before" :after="c.after" :gone="c.kind === 'removed'" />
        <p v-if="noTime(b, c)" class="help">No time is given, so the website shows it as all day. If that is not right, add a time.</p>
        <p v-if="hours(b, c)" class="changes__say">{{ hours(b, c) }}</p>
        <label v-for="q in beside.get(c)" :key="q.key" class="tick">
          <input type="checkbox" :checked="q.answered" @change="answer(q, ($event.target as HTMLInputElement).checked)">
          <span>This answers the question “{{ q.ask.question }}”<span class="help">{{ q.answered ? ' It will not be asked again.' : pencilled(q.ask) ? ' Then “To be confirmed” goes away. Leave this empty if it is still open.' : ' Leave this empty if it is still open.' }}</span></span>
        </label>
        <p class="changes__do">
          <RouterLink v-if="b.entry.value" :to="linkTo(b, c.kind === 'removed' || c.kind === 'order' ? [] : c.at)" class="link">{{ b.entry.from && c.kind !== 'added' ? 'Change it' : 'Read it, or change it' }}</RouterLink>
          <button v-if="b.entry.from" type="button" class="link" @click="leaveOut(b, c)">{{ !b.entry.value ? 'Keep the post' : c.kind === 'added' ? 'Leave it out' : c.kind === 'removed' ? 'Keep it' : 'Leave it as it was' }}</button>
        </p>
      </li>
    </ul>
    <div v-if="b.key === 'church' && ownTimes.length" class="note">
      <p><strong>Is this still right with the new service time?</strong> These words name a time of their own, so they do not change by themselves.</p>
      <ul><li v-for="t in ownTimes" :key="t.doc.id + t.at.join('.')"><RouterLink :to="linkTo({ kind: 'doc', key: t.doc.id }, t.at)">{{ t.doc.title }}</RouterLink>: “{{ t.words }}”<span v-if="t.mine" class="help"> You changed this already.</span></li></ul>
    </div>
    <label v-if="b.entry.later || b.problems.length || plain.length + answers.length > 1" class="tick"><input type="checkbox" :checked="!b.entry.later" @change="b.entry.later = !($event.target as HTMLInputElement).checked"><span>Publish this now<span class="help">{{ b.entry.later ? ' It stays on this device for another time.' : '' }}</span></span></label>
  </section>

  <section v-if="answers.length" class="bundle">
    <h2>Questions you answered</h2>
    <ul class="changes">
      <li v-for="q in answers" :key="q.key"><h3>{{ q.doc.title }}</h3><p>{{ q.ask.question }}</p><p class="changes__do"><strong>Yes, this is right.</strong><button type="button" class="link" @click="answer(q, false); focusTitle()">Take that back</button></p></li>
    </ul>
  </section>

  <div v-if="bundles.length || answers.length" class="end end--publish">
    <p v-if="mixed.length" class="help">First choose between the two versions at the top.</p>
    <p v-else-if="broken.length" class="help">{{ count(broken.length, 'part still needs', 'parts still need') }} something first. Fix it, or untick “Publish this now” to leave it for later.</p>
    <button type="button" class="button button--publish" :disabled="!can" @click="send">{{ busy ? 'One moment…' : press }}</button>
  </div>
</template>

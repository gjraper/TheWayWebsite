<script setup lang="ts">
import { computed, nextTick, ref } from 'vue'
import { useRouter } from 'vue-router'
import { answer, ask, linkTo, newPost, questions, state, undo, waiting, type Asked } from '../store'
import type { Past } from '../api'
import { stay, toTitle } from '../form'
import { pastWords, whenWords } from '../lib/words'

const router = useRouter()
const first = computed(() => state.user!.name.split(' ')[0])
const hour = new Date().getHours()
const hello = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening'
const write = () => router.push(`/blog/${newPost()}`)

/* --- Questions: one page at a time, so the list stays short --- */
const FEW = 3
const all = ref(false)
/** Answered just now: they stay in place, so nothing jumps under the finger. */
const open = computed(() => questions.value.filter(q => q.at))
const left = computed(() => open.value.filter(q => !q.answered).length)
const groups = computed(() => {
  const map = new Map<string, Asked[]>()
  for (const q of all.value ? open.value : open.value.slice(0, FEW)) map.set(q.doc.title, [...(map.get(q.doc.title) ?? []), q])
  return [...map]
})
const box = ref<HTMLElement>()
async function more() {
  all.value = true
  await nextTick()
  box.value?.querySelectorAll<HTMLElement>('.asked button')[FEW]?.focus()
}
const change = (q: Asked) => linkTo({ kind: 'doc', key: q.doc.id }, q.at!)

/* --- Lately --- */
const busy = ref(''), wrong = ref(''), shown = ref(5)
/** What one publish changed, line by line. The server names the page in front only if there were several. */
const lines = (p: Past) => [...p.what.flatMap(w => {
  const name = `${w.replace(/^(?:Undone: |Put back: )?(?:Blog: )?/, '')}, `, own = p.details?.filter(d => p.what.length === 1 || d.startsWith(name)) ?? []
  return own.length ? own : [w]
}), ...(p.what.length > 1 && p.details?.at(-1) === 'and more' ? ['and more'] : [])]
async function takeBack(p: Past) {
  const yes = await ask({
    title: 'Undo this change?',
    text: `By ${p.who}, ${whenWords(p.when)}. The website goes back to how it was before, at once. This takes back:`,
    list: lines(p),
    options: [{ label: 'Yes, undo it', value: 'yes', strong: true }],
  })
  if (!yes) return
  busy.value = p.id
  wrong.value = ''
  try { await undo(p.id); scrollTo({ top: 0 }); toTitle() } catch (e) { wrong.value = (e as Error).message }
  busy.value = ''
}
</script>

<template>
  <h1 tabindex="-1" class="stroke">{{ hello }}, {{ first }}</h1>

  <div class="start">
    <nav aria-label="What would you like to do?" class="choices">
      <h2>What would you like to do?</h2>
      <ul>
        <li><button type="button" class="choice" @click="write">Write a blog post</button><RouterLink to="/blog">See all posts</RouterLink></li>
        <li><RouterLink to="/calendar/new" class="choice">Add an event</RouterLink></li>
        <li><RouterLink to="/calendar" class="choice">Change or cancel an event or a service</RouterLink></li>
        <li><RouterLink to="/page/messages?add=1" class="choice">Add a recent message</RouterLink><RouterLink to="/page/messages">See all messages</RouterLink></li>
        <li><RouterLink to="/pages" class="choice">Change words on a page</RouterLink></li>
        <li><RouterLink to="/page/church" class="choice">Service time and address</RouterLink></li>
      </ul>
      <p v-if="!waiting" class="help">Nothing goes on the website until you publish it, and a mistake is easy to undo.</p>
    </nav>

    <section v-if="open.length" ref="box" class="waiting" aria-labelledby="waiting-title">
      <h2 id="waiting-title">Waiting for an answer</h2>
      <p class="help" role="status">{{ left ? `${left === 1 ? 'One thing' : `${left} things`} on the website that nobody has confirmed yet.` : 'Everything is answered. Thank you!' }}</p>
      <div v-for="[title, qs] in groups" :key="title">
        <h3>{{ title }}</h3>
        <ul>
          <li v-for="q in qs" :key="q.key" class="asked">
            <p class="asked__q">{{ q.ask.question }}</p>
            <blockquote v-if="!q.answered"><span :class="q.changed || q.retimed ? 'mark' : 'visually-hidden'">{{ q.changed ? 'Your words, not published yet:' : q.retimed ? 'With your new service time, not published yet:' : 'On the website now:' }}</span>{{ q.changed || q.retimed ? '\n' : ' ' }}{{ q.words }}</blockquote>
            <p v-if="q.answered" class="asked__do"><span role="status">Thank you. Marked as right.</span><button type="button" class="link" @click="answer(q, false); stay($event, '.asked')">Take that back</button></p>
            <p v-else class="asked__do">
              <button type="button" class="button button--small button--quiet" @click="answer(q, true); stay($event, '.asked')">Yes, this is right</button>
              <RouterLink :to="change(q)" class="link">Change it</RouterLink>
            </p>
          </li>
        </ul>
      </div>
      <button v-if="!all && open.length > FEW" type="button" class="link" @click="more">Show all {{ open.length }} questions</button>
    </section>
  </div>

  <section class="lately" aria-labelledby="lately-title">
    <h2 id="lately-title">Lately</h2>
    <p v-if="!state.history.length" class="help">When something is published from here, you see it in this list, and you can undo it.</p>
    <p v-if="wrong" class="problem" role="alert">{{ wrong }}</p>
    <ul>
      <li v-for="p in state.history.slice(0, shown)" :key="p.id">
        <div>
          <p><strong>{{ p.who }}</strong> {{ whenWords(p.when) }}<br>{{ pastWords(p.what) }}</p>
          <ul v-if="p.details?.length" class="help"><li v-for="d in p.details.slice(0, p.details.length > 4 ? 3 : 4)" :key="d">{{ d }}</li><li v-if="p.details.length > 4">and {{ p.details.length - 3 }} more</li></ul>
        </div>
        <button v-if="p.canUndo" type="button" class="link" :disabled="!!busy" :aria-label="`Undo: ${pastWords(p.what)}`" @click="takeBack(p)">{{ busy === p.id ? 'One moment…' : 'Undo' }}</button>
        <p v-else class="help">Undone, or changed again since</p>
      </li>
    </ul>
    <button v-if="state.history.length > shown" type="button" class="link" @click="shown += 10">Show older changes</button>
  </section>
</template>

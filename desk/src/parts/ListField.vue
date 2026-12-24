<script setup lang="ts">
/** A list: add, remove (and put back), move up and down. Items with several fields open when asked. */
import { nextTick, onBeforeUnmount, reactive, ref, toRaw, watch } from 'vue'
import { clone, pair, type Value } from '../lib/change'
import { fresh, newestFirst as dated, untouched, type ListLike } from '../lib/lists'
import { dateWords, fill } from '../lib/words'
import { fieldId, useForm } from '../form'
import { tokens } from '../store'
import Fields from './Fields.vue'
import QuestionNote from './QuestionNote.vue'

const { field, items, at, level } = defineProps<{ field: ListLike; items: Value[]; at: string[]; level: number }>()
const form = useForm()
const box = ref<HTMLElement>()
const said = ref('')
const removed = ref<{ item: Value; index: number; name: string }>()

const path = (i: number) => [...at, String(i)]
const itemId = (i: number) => fieldId(path(i))
const newestFirst = dated(field)
const name = (i: number): string => (field.type === 'texts' ? `${field.item} ${i + 1}` : items[i][field.title]?.trim() || `New ${field.item}`)
const detail = (item: Value): string => (field.type === 'list' && item.date ? dateWords(item.date) : field.type === 'list' && item.time ? fill(item.time, tokens.value) : '')

/** Which items are open. By the item itself, so it stays open when it moves. */
const open = reactive(new Set<object>())
const raw = (i: number) => toRaw(items[i]) as object
items.forEach((_, i) => { if (field.type === 'list' && `${form.target}.`.startsWith(`${path(i).join('.')}.`)) open.add(raw(i)) })
// The website was read again and joined with this: new objects, and the same items stay open.
watch(() => items, (now, was) => { for (const [i, j] of pair(field, was, now)) if (open.has(toRaw(was[i]))) open.add(raw(j)) })
const isOpen = (i: number) => open.has(raw(i)) || (form.showAll.value && field.type === 'list' && hasProblem(i))
const hasProblem = (i: number) => field.type === 'list' && field.fields.some(f => form.problem([...path(i), f.key]))
const toggle = (i: number) => { if (isOpen(i)) open.delete(raw(i)); else open.add(raw(i)) }
const asks = (i: number) => form.asked(path(i)).filter(q => !q.answered).length

const focusIn = async (i: number, what: string) => {
  await nextTick()
  box.value?.querySelector<HTMLElement>(`[data-item="${i}"]`)?.querySelector<HTMLElement>(what)?.focus()
}
async function add() {
  const i = newestFirst ? 0 : items.length
  items.splice(i, 0, fresh(field))
  if (field.type === 'list') open.add(raw(i))
  removed.value = undefined
  await focusIn(i, 'input, textarea')
}
defineExpose({ add })

function remove(i: number) {
  removed.value = { item: clone(toRaw(items[i])), index: i, name: field.type === 'texts' ? String(items[i]).slice(0, 40) : name(i) }
  items.splice(i, 1)
  nextTick(() => box.value?.querySelector<HTMLElement>('.removed button')?.focus())
}
async function putBack() {
  const r = removed.value!
  items.splice(r.index, 0, r.item)
  removed.value = undefined
  await focusIn(r.index, 'button, textarea')
}
async function move(i: number, by: number) {
  const j = i + by
  if (j < 0 || j >= items.length) return
  said.value = `${name(i)} is now ${j + 1} of ${items.length}.`
  items.splice(j, 0, items.splice(i, 1)[0])
  await focusIn(j, by < 0 ? '[data-up]' : '[data-down]')
}
/** Added and never written in: taken away again. */
onBeforeUnmount(() => { for (let i = items.length - 1; i >= 0; i--) if (untouched(field, items[i])) items.splice(i, 1) })
</script>

<template>
  <section ref="box" class="list" :aria-labelledby="`${fieldId(at)}-name`">
    <component :is="`h${level}`" :id="`${fieldId(at)}-name`" class="part__name">{{ field.label }}</component>
    <p v-if="field.help" class="help">{{ field.help }}</p>
    <p v-if="field.type === 'list' && items.length > 1" class="help">Press a name to open it. The arrows change the order.</p>
    <button v-if="newestFirst" type="button" class="button button--quiet" :disabled="items.length >= (field.max ?? 200)" @click="add">Add a {{ field.item }}</button>
    <p v-if="removed" class="removed"><span role="status">“{{ removed.name }}” is removed.</span> <button type="button" class="link" @click="putBack">Put it back</button></p>

    <ol class="items">
      <li v-for="(item, i) in items" :id="itemId(i)" :key="i" :data-item="i" class="item" :class="{ 'item--open': field.type === 'list' && isOpen(i) }">
        <div v-if="field.type === 'list'" class="item__head">
        <button type="button" class="item__name" :aria-expanded="isOpen(i)" @click="toggle(i)">
          <span class="item__title">{{ name(i) }}</span>
          <span v-if="detail(item)" class="item__detail">{{ detail(item) }}</span>
          <span v-if="hasProblem(i)" class="problem">Something is missing here</span>
          <span v-else-if="asks(i)" class="mark">Has a question</span>
          <span class="item__do" aria-hidden="true">{{ isOpen(i) ? 'Close' : 'Open' }}</span>
        </button>
        <span v-if="items.length > 1" class="item__move">
          <button type="button" class="tool" data-up :aria-disabled="i === 0" :aria-label="`Move ${name(i)} up`" @click="move(i, -1)">↑</button>
          <button type="button" class="tool" data-down :aria-disabled="i === items.length - 1" :aria-label="`Move ${name(i)} down`" @click="move(i, 1)">↓</button>
        </span>
        </div>
        <div v-if="field.type === 'texts' || isOpen(i)" class="item__body">
          <QuestionNote v-for="q in form.asked(path(i))" :key="q.key" :asked="q" />
          <template v-if="field.type === 'texts'">
            <label :for="`${itemId(i)}-text`" class="visually-hidden">{{ name(i) }}</label>
            <textarea
              :id="`${itemId(i)}-text`" v-grow rows="1" :value="item" :aria-invalid="!!form.problem(path(i))" :aria-describedby="form.problem(path(i)) ? `${itemId(i)}-problem` : undefined"
              @input="items[i] = ($event.target as HTMLTextAreaElement).value.replace(/\s*\n\s*/g, ' ')" @keydown.enter.prevent @blur="items[i] = String(items[i]).trim(); form.leave(path(i))"
            />
            <p v-if="form.problem(path(i))" :id="`${itemId(i)}-problem`" class="problem">{{ form.problem(path(i)) }}</p>
          </template>
          <Fields v-else :fields="field.fields" :value="item" :at="path(i)" :level="level + 1" />
          <p class="item__tools">
            <template v-if="field.type === 'texts'">
              <button type="button" class="tool" data-up :aria-disabled="i === 0" :aria-label="`Move ${name(i)} up`" @click="move(i, -1)">↑ Up</button>
              <button type="button" class="tool" data-down :aria-disabled="i === items.length - 1" :aria-label="`Move ${name(i)} down`" @click="move(i, 1)">↓ Down</button>
            </template>
            <button type="button" class="tool" :aria-label="`Remove ${name(i)}`" @click="remove(i)">Remove</button>
          </p>
        </div>
      </li>
    </ol>
    <button v-if="!newestFirst" type="button" class="button button--quiet" :disabled="items.length >= (field.max ?? 50)" @click="add">Add a {{ field.item }}</button>
    <p class="visually-hidden" role="status">{{ said }}</p>
  </section>
</template>

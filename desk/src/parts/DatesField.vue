<script setup lang="ts">
/** Dates that are called off, chosen from the days on which it would take place. */
import { computed, nextTick, ref } from 'vue'
import type { Value } from '../lib/change'
import { dateWords } from '../lib/words'

const { value, name, coming } = defineProps<{ label: string; help?: string; value: Value; name: string; coming: string[] }>()
const box = ref<HTMLElement>()
const dates = computed<string[]>(() => [...(value[name] ?? [])].sort())
const free = computed(() => coming.filter(d => !dates.value.includes(d)))

function put(list: string[]) { if (list.length) value[name] = list.sort(); else delete value[name] }
function add(e: Event) {
  const s = e.target as HTMLSelectElement
  if (s.value) put([...dates.value, s.value])
  s.value = ''
}
async function remove(d: string) {
  put(dates.value.filter(x => x !== d))
  await nextTick()
  box.value?.querySelector<HTMLElement>('button, select')?.focus()
}
</script>

<template>
  <div ref="box">
    <p :id="`dates-${name}`" class="label">{{ label }}</p>
    <p v-if="help" class="help">{{ help }}</p>
    <ul v-if="dates.length" class="dates">
      <li v-for="d in dates" :key="d">{{ dateWords(d) }} <button type="button" class="link" :aria-label="`Put back ${dateWords(d)}`" @click="remove(d)">Put it back</button></li>
    </ul>
    <select v-if="free.length" :aria-labelledby="`dates-${name}`" @change="add">
      <option value="">{{ dates.length ? 'Choose another date…' : 'None. Choose a date…' }}</option>
      <option v-for="d in free" :key="d" :value="d">{{ dateWords(d) }}</option>
    </select>
    <p v-else class="help">Choose the date and how it repeats first.</p>
  </div>
</template>

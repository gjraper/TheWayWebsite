<script setup lang="ts">
/** The text of a post, with buttons for the few things a post can have. */
import { computed, nextTick, ref } from 'vue'
import type { Field } from '../../../src/content/schema'
import type { Value } from '../lib/change'
import { TOOLS, nextLine, type Edit } from '../lib/marks'
import { fieldId, useForm } from '../form'

const { field, value } = defineProps<{ field: Field; value: Value }>()
const form = useForm()
const at = [field.key], id = fieldId(at)
const area = ref<HTMLTextAreaElement>(), linking = ref<HTMLDialogElement>()
const link = ref({ words: '', to: '', wrong: '' })

/** Signs that visitors never see: a link, bold, a heading, a quote. */
const signs = computed(() => /\]\(|\*\S|^(?:#{1,6}|>) /m.test(value.body ?? ''))

/** Written the way typing is, so that Undo on the keyboard still works. */
function put({ from, to, text, select }: Edit) {
  const a = area.value!
  a.focus()
  a.setSelectionRange(from, to)
  if (!(text ? document.execCommand('insertText', false, text) : document.execCommand('delete'))) {
    a.setRangeText(text, from, to, 'end')
    value.body = a.value
  }
  a.setSelectionRange(...select)
}
const use = (name: keyof typeof TOOLS) => { const a = area.value!; put(TOOLS[name](a.value, a.selectionStart, a.selectionEnd)) }

function keys(e: KeyboardEvent) {
  const a = area.value!
  if ((e.metaKey || e.ctrlKey) && !e.altKey && (e.key === 'b' || e.key === 'i')) { e.preventDefault(); use(e.key === 'b' ? 'Bold' : 'Italic') }
  if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && a.selectionStart === a.selectionEnd) {
    const edit = nextLine(a.value, a.selectionStart)
    if (edit) { e.preventDefault(); put(edit) }
  }
}

let spot: [number, number] = [0, 0]
async function startLink() {
  const a = area.value!
  spot = [a.selectionStart, a.selectionEnd]
  link.value = { words: a.value.slice(...spot).replace(/\s+/g, ' ').trim(), to: '', wrong: '' }
  linking.value!.showModal()
  await nextTick()
  linking.value!.querySelector<HTMLElement>(link.value.words ? '[name=to]' : '[name=words]')!.focus()
}
function addLink() {
  let to = link.value.to.trim()
  if (/^[^\s@/]+@[^\s@/]+\.[a-z]+$/i.test(to)) to = `mailto:${to}`
  else if (!/^(?:https?:\/\/|mailto:|\/)/i.test(to)) to = `https://${to}`
  to = to.replace(/^http:/i, 'https:')
  if (!/^(?:https:\/\/[^\s/()<>]+\.[^\s()<>]+|mailto:[^\s()<>]+|\/(?![/\\])[^\s()<>]*)$/i.test(to)) { link.value.wrong = 'This does not look like an address. Copy it from the top of your browser and paste it here.'; return }
  linking.value!.close()
  const text = `[${(link.value.words.trim() || to.replace(/^(?:https:\/\/|mailto:)/, '')).replace(/[[\]]/g, '')}](${to})`
  put({ from: spot[0], to: spot[1], text, select: [spot[0] + text.length, spot[0] + text.length] })
}
</script>

<template>
  <div class="field" :class="{ 'field--wrong': form.problem(at) }">
    <label :for="id">{{ field.label }}</label>
    <div class="tools" role="group" aria-label="Make it a heading, bold, and so on">
      <button v-for="(_, name) in TOOLS" :key="name" type="button" class="tool" :class="`tool--${name.toLowerCase()}`" @click="use(name)">{{ name }}</button>
      <button type="button" class="tool" @click="startLink">Link</button>
    </div>
    <textarea :id="id" ref="area" v-model="value.body" v-grow class="writing" rows="12" :aria-describedby="`${id}-help${form.problem(at) ? ` ${id}-problem` : ''}`" :aria-invalid="!!form.problem(at)" @keydown="keys" @blur="form.leave(at)" />
    <p :id="`${id}-help`" class="help">Leave an empty line to begin a new paragraph. Choose some words, then press a button above to change how they look.</p>
    <p v-if="signs" class="said">Signs like [ ] ( ), ** and ## are only for the Desk, and visitors do not see them. Please leave them where they are.<span class="narrow"> Press “See how it will look” at the top to see it as visitors do.</span></p>
    <p v-if="form.problem(at)" :id="`${id}-problem`" class="problem">{{ form.problem(at) }}</p>

    <dialog ref="linking" class="ask" aria-labelledby="link-title" @close="area?.focus()">
      <h2 id="link-title">Add a link</h2>
      <!-- Not a form of its own: it stands inside the form of the post. -->
      <div class="fields" @keydown.enter.prevent="addLink">
        <div class="field"><label for="link-words">The words people press on</label><input id="link-words" v-model="link.words" name="words" type="text"></div>
        <div class="field"><label for="link-to">Where it goes</label><p id="link-help" class="help">Paste a web address, or write an e-mail address.</p><input id="link-to" v-model="link.to" name="to" type="text" inputmode="url" autocapitalize="off" aria-describedby="link-help link-wrong"><p id="link-wrong" class="problem" role="alert">{{ link.wrong }}</p></div>
      </div>
      <p class="ask__do"><button type="button" class="button" @click="addLink">Add the link</button><button type="button" class="link" @click="linking?.close()">Cancel</button></p>
    </dialog>
  </div>
</template>

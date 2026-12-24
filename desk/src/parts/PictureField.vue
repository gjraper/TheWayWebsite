<script setup lang="ts">
/** The photograph of a post: choose or drop a file; it is made smaller and kept on this device. */
import { nextTick, ref } from 'vue'
import { slugify, type Field } from '../../../src/content/schema'
import type { Value } from '../lib/change'
import { extension, readPicture } from '../lib/picture'
import { fieldId, useForm } from '../form'
import { addPicture, pictureUrl } from '../store'

const { field, value, at } = defineProps<{ field: Extract<Field, { type: 'image' }>; value: Value; at: string[] }>()
const form = useForm()
const id = fieldId(at), altAt = [...at, 'alt']
const busy = ref(false), over = ref(false), wrong = ref('')
const picker = ref<HTMLInputElement>()

async function take(file?: File | null) {
  over.value = false
  if (!file || busy.value) return
  busy.value = true
  wrong.value = ''
  try {
    const p = await readPicture(file)
    const name = `${slugify(value.title || 'photo').slice(0, 60).replace(/-+$/, '') || 'photo'}-${Math.random().toString(36).slice(2, 8)}.${extension(p.blob)}`
    await addPicture(name, p.blob)
    value.image = { src: `/images/blog/${name}`, width: p.width, height: p.height, alt: value.image?.alt ?? '' }
    await nextTick()
    document.getElementById(fieldId(altAt))?.focus()
  } catch (e) { wrong.value = (e as Error).message } finally {
    busy.value = false
    if (picker.value) picker.value.value = ''
  }
}
</script>

<template>
  <p class="label">{{ field.label }}<span class="maybe"> (optional)</span></p>
  <div class="picture" :class="{ 'picture--over': over }" @dragover.prevent="over = true" @dragleave="over = false" @drop.prevent="take($event.dataTransfer?.files[0])">
    <img v-if="value.image" :src="pictureUrl(value.image.src)" :width="value.image.width" :height="value.image.height" :alt="value.image.alt">
    <p class="picture__do">
      <!-- The real file picker is the label; the input stays reachable with the keyboard. -->
      <input :id="`${id}-file`" ref="picker" type="file" accept="image/*" class="visually-hidden" @change="take(($event.target as HTMLInputElement).files?.[0])">
      <label :for="`${id}-file`" class="button button--quiet">{{ busy ? 'One moment…' : value.image ? 'Choose another photograph' : 'Choose a photograph' }}</label>
      <button v-if="value.image" type="button" class="link" @click="delete value.image">Take it away</button>
      <span v-else class="picture__drop">or drop one here</span>
    </p>
  </div>
  <p v-if="wrong" class="problem" role="alert">{{ wrong }}</p>
  <template v-if="value.image">
    <label :for="fieldId(altAt)">Describe the photo for someone who cannot see it</label>
    <p :id="`${id}-help`" class="help">For example: Children planting flowers beside the front door.</p>
    <textarea :id="fieldId(altAt)" v-grow rows="1" :value="value.image.alt" :aria-describedby="`${id}-help ${id}-alt-problem`" :aria-invalid="!!form.problem(altAt)" @input="value.image.alt = ($event.target as HTMLTextAreaElement).value.replace(/\s*\n\s*/g, ' ')" @keydown.enter.prevent @blur="value.image && (value.image.alt = value.image.alt.trim()); form.leave(altAt)" />
    <p v-if="form.problem(altAt)" :id="`${id}-alt-problem`" class="problem">{{ form.problem(altAt) }}</p>
  </template>
</template>

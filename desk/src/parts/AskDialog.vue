<script setup lang="ts">
/** “Are you sure?”, in the middle of the screen. Escape, or Cancel, changes nothing. */
import { nextTick, ref, watch } from 'vue'
import { state } from '../store'

const dialog = ref<HTMLDialogElement>()
let back: HTMLElement | null = null
watch(() => state.ask, async q => {
  if (!q) { dialog.value?.close(); if (back?.isConnected) back.focus(); return }
  back = document.activeElement as HTMLElement
  await nextTick()
  dialog.value?.showModal()
})
</script>

<template>
  <dialog ref="dialog" class="ask" :aria-labelledby="state.ask ? 'ask-title' : undefined" @cancel.prevent="state.ask?.answer()">
    <template v-if="state.ask">
      <h2 id="ask-title">{{ state.ask.title }}</h2>
      <p>{{ state.ask.text }}</p>
      <ul v-if="state.ask.list" class="ask__list"><li v-for="l in state.ask.list" :key="l">{{ l }}</li></ul>
      <p class="ask__do">
        <button v-for="o in state.ask.options" :key="o.value" type="button" class="button" :class="{ 'button--quiet': !o.strong }" @click="state.ask?.answer(o.value)">{{ o.label }}</button>
        <button type="button" class="link" autofocus @click="state.ask?.answer()">Cancel</button>
      </p>
    </template>
  </dialog>
</template>

<script setup lang="ts">
/** The words of one page. */
import { computed, nextTick, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { checkDoc } from '../../../src/content/schema'
import { tidy } from '../lib/change'
import { goTo, provideForm } from '../form'
import { bundles, docOf, openDoc, state } from '../store'
import Fields from '../parts/Fields.vue'

const { id } = defineProps<{ id: string }>()
const route = useRoute(), router = useRouter()
const doc = docOf(id)
if (!doc || id === 'events') router.replace(id === 'events' ? '/calendar' : '/pages')
const entry = openDoc(doc && id !== 'events' ? id : 'home')
const problems = computed(() => (doc ? checkDoc(id, tidy(doc.fields, entry.value)) : []))
const form = provideForm(id, problems, String(route.query.at ?? ''))
form.showAll.value = !!route.query.fix

const parts = computed(() => (doc && doc.fields.length > 2 ? doc.fields : []))
const changed = computed(() => bundles.value.some(b => b.kind === 'doc' && b.key === id))
const back = computed(() => (['church', 'messages'].includes(id) ? { to: '/', name: 'the start' } : { to: '/pages', name: 'the pages' }))
const sheet = ref<HTMLElement>()

onMounted(async () => {
  if (!route.query.add) return
  await nextTick()
  sheet.value?.querySelector<HTMLElement>('.list > .button')?.click()
  router.replace(route.path) // so that coming back does not add another
})
function done() {
  if (problems.value.length) { form.showAll.value = true; goTo(problems.value[0]!.at) } else router.push(changed.value ? '/review' : back.value.to)
}
</script>

<template>
  <div v-if="doc" ref="sheet">
    <p class="back"><RouterLink :to="back.to">Back to {{ back.name }}</RouterLink></p>
    <h1 tabindex="-1">{{ doc.title }}</h1>
    <p class="lead">{{ doc.about }} <a v-if="state.siteUrl" :href="state.siteUrl + doc.path" target="_blank" rel="noopener">See it on the site<span class="visually-hidden"> (opens a new tab)</span></a></p>
    <div :class="{ beside: parts.length }">
      <nav v-if="parts.length" class="parts" aria-label="Parts of this page">
        <ul><li v-for="f in parts" :key="f.key"><button type="button" class="link" @click="goTo([f.key])">{{ f.label }}</button></li></ul>
      </nav>
      <form novalidate :class="{ only: doc.fields.length === 1 }" @submit.prevent="done">
        <Fields :fields="doc.fields" :value="entry.value" />
        <div class="end">
          <p v-if="form.showAll.value && problems.length" class="problem" role="alert">{{ problems.length === 1 ? 'One thing' : `${problems.length} things` }} on this page still need{{ problems.length === 1 ? 's your attention. It is' : ' your attention. They are' }} marked in red.</p>
          <button class="button">{{ changed ? 'Done. Show me what changed' : 'Done' }}</button>
          <p class="help">What you write is kept as you type.</p>
        </div>
      </form>
    </div>
  </div>
</template>

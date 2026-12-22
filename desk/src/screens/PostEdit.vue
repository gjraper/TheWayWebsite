<script setup lang="ts">
/** One blog post: the form, the writing area, and how it will look. */
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { post as postDoc } from '../../../src/content/schema'
import { postHtml } from '../../../src/lib/postHtml'
import { tidy } from '../lib/change'
import { checkPostToday } from '../lib/post'
import { dateWords } from '../lib/words'
import { goTo, provideForm, toTitle } from '../form'
import { ask, openPost, pictureUrl, postAddress, state } from '../store'
import Fields from '../parts/Fields.vue'
import WritingArea from '../parts/WritingArea.vue'

const { id } = defineProps<{ id: string }>()
const route = useRoute(), router = useRouter()
const found = openPost(id)
if (!found) router.replace('/blog')
const entry = found ?? { base: null, from: null, value: null }
const isNew = !entry.from
const problems = computed(() => (entry.value ? checkPostToday(tidy(postDoc.fields, entry.value)) : []))
const form = provideForm(null, problems, String(route.query.at ?? ''))
form.showAll.value = !!route.query.fix

const order = ['title', 'date', 'author', 'image', 'summary']
const fields = order.map(k => postDoc.fields.find(f => f.key === k)!)
const body = postDoc.fields.find(f => f.key === 'body')!
const look = ref(false)
const html = computed(() => postHtml(entry.value?.body ?? ''))

function done() {
  if (problems.value.length) { look.value = false; form.showAll.value = true; goTo(problems.value[0]!.at) } else router.push('/review')
}
async function takeDown() {
  const yes = await ask(isNew
    ? { title: 'Throw this post away?', text: 'It was never published, so nobody else has a copy of it.', options: [{ label: 'Yes, throw it away', value: 'yes', strong: true }] }
    : { title: 'Take this post down?', text: 'It disappears from the website when you publish. You can undo that later, under “Lately” on the first screen.', options: [{ label: 'Yes, take it down', value: 'yes', strong: true }] })
  if (!yes) return
  if (isNew) { await router.push('/blog'); delete state.kept.posts[id] } else { entry.value = null; toTitle() }
}
const bringBack = () => { delete state.kept.posts[id]; router.replace('/blog') }
</script>

<template>
  <p class="back"><RouterLink to="/blog">Back to the blog</RouterLink></p>
  <template v-if="found && !entry.value">
    <h1 tabindex="-1">{{ entry.from.title }}</h1>
    <p class="lead">This post will be taken down when you publish.</p>
    <p><button type="button" class="button" @click="bringBack">Keep it on the website</button></p>
  </template>
  <template v-else-if="entry.value">
    <h1 tabindex="-1">{{ isNew ? 'Write a blog post' : 'Change a blog post' }}</h1>
    <p v-if="!isNew && state.siteUrl" class="lead"><a :href="`${state.siteUrl}/blog/${id}`" target="_blank" rel="noopener">See it on the site<span class="visually-hidden"> (opens a new tab)</span></a></p>

    <div class="tabs" role="group" aria-label="Write, or see how it will look">
      <button type="button" :aria-pressed="!look" @click="look = false">Write</button>
      <button type="button" :aria-pressed="look" @click="look = true">See how it will look</button>
    </div>
    <div class="write" :class="{ 'write--look': look }">
      <form novalidate class="write__form" @submit.prevent="done">
        <Fields :fields="fields" :value="entry.value" />
        <WritingArea :field="body" :value="entry.value" />
        <div class="end">
          <p v-if="form.showAll.value && problems.length" class="problem" role="alert">{{ problems.length === 1 ? 'One thing is still missing. It is' : `${problems.length} things are still missing. They are` }} marked in red.</p>
          <p class="end__do"><button class="button">Done. Show me what changed</button><button type="button" class="link" @click="takeDown">{{ isNew ? 'Throw this post away' : 'Take this post down' }}</button></p>
          <p v-if="isNew && entry.value.title" class="help">Its address will be {{ state.siteUrl.replace(/^https?:\/\//, '') }}/blog/{{ postAddress(id) }}. After publishing, the address stays the same even if you change the title.</p>
          <p class="help">What you write is kept as you type.</p>
        </div>
      </form>
      <article class="look" aria-label="How it will look">
        <h2>{{ entry.value.title || 'The title comes here' }}</h2>
        <p class="look__by">{{ dateWords(entry.value.date) }}{{ entry.value.author && `, by ${entry.value.author}` }}</p>
        <img v-if="entry.value.image" :src="pictureUrl(entry.value.image.src)" :width="entry.value.image.width" :height="entry.value.image.height" :alt="entry.value.image.alt">
        <!-- The one place with v-html: postHtml writes it itself, from text in which HTML is switched off. -->
        <!-- eslint-disable-next-line vue/no-v-html -->
        <div v-if="entry.value.body.trim()" class="look__text" v-html="html" />
        <p v-else class="help">What you write appears here as visitors will see it.</p>
      </article>
    </div>
  </template>
</template>

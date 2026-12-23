<script setup lang="ts">
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import type { Post } from '../../../src/content/schema'
import { dateWords } from '../lib/words'
import { bundles, newPost, pictureUrl, state } from '../store'

const router = useRouter()
const write = () => router.push(`/blog/${newPost()}`)
/** Posts on the website and posts still being written, newest first. */
const posts = computed(() => {
  const mine = new Map(bundles.value.filter(b => b.kind === 'post').map(b => [b.key, b]))
  const all = state.content!.posts.map(p => {
    const b = mine.get(p.slug)
    return { key: p.slug, post: (b?.entry.value ?? p.value) as Post, mark: !b ? '' : b.entry.value ? 'Changed, not published yet' : 'Will be taken down' }
  })
  for (const b of mine.values()) if (!b.entry.from) all.push({ key: b.key, post: b.entry.value, mark: 'Not published yet' })
  return all.sort((a, b) => (a.post.date < b.post.date ? 1 : -1))
})
</script>

<template>
  <p class="back"><RouterLink to="/">Back to the start</RouterLink></p>
  <h1 tabindex="-1">Blog</h1>
  <p><button type="button" class="button" @click="write">Write a new post</button></p>
  <p v-if="!posts.length" class="lead">There are no posts yet. Yours can be the first.</p>
  <ul v-else class="rows">
    <li v-for="{ key, post, mark } in posts" :key="key">
      <RouterLink :to="`/blog/${key}`" class="row row--post">
        <img v-if="post.image" :src="pictureUrl(post.image.src)" alt="" :width="post.image.width" :height="post.image.height" loading="lazy">
        <span class="row__name">{{ post.title || 'A post without a title' }}</span>
        <span class="row__more">{{ dateWords(post.date) }}, by {{ post.author }}</span>
        <span v-if="mark" class="mark">{{ mark }}</span>
      </RouterLink>
    </li>
  </ul>
</template>

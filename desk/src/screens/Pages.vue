<script setup lang="ts">
import { docs } from '../../../src/content/schema'
const pages = docs.filter(d => !['church', 'events', 'messages'].includes(d.id))
</script>

<template>
  <p class="back"><RouterLink to="/">Back to the start</RouterLink></p>
  <h1 tabindex="-1">Which page?</h1>
  <ul class="rows">
    <li v-for="d in pages" :key="d.id"><RouterLink :to="`/page/${d.id}`" class="row"><span class="row__name">{{ d.title }}</span><span class="row__more">{{ d.about }}</span></RouterLink></li>
  </ul>
  <p class="help">Looking for something else? <RouterLink to="/page/church">Service time and address</RouterLink>, <RouterLink to="/calendar">events</RouterLink>, <RouterLink to="/page/messages">recent messages</RouterLink> and <RouterLink to="/blog">blog posts</RouterLink> have their own screens.</p>
</template>

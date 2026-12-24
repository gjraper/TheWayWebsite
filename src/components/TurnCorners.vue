<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import { neighbours } from '@/content/chapters'
import IconArrow from './icons/IconArrow.vue'

const route = useRoute()
const pages = computed(() => neighbours(route.path))
</script>

<template>
  <nav class="turn-corners" aria-label="Turn the page">
    <RouterLink v-if="pages.prev" :to="pages.prev.path" class="turn turn--prev" rel="prev">
      <span class="turn__dir"><IconArrow dir="left" /> Previous page</span>
      <span class="turn__title">{{ pages.prev.numeral }} · {{ pages.prev.title }}</span>
    </RouterLink>
    <span v-else />
    <RouterLink v-if="pages.next" :to="pages.next.path" class="turn turn--next" rel="next">
      <span class="turn__dir">Turn the page <IconArrow /></span>
      <span class="turn__title">{{ pages.next.numeral }} · {{ pages.next.title }}</span>
    </RouterLink>
  </nav>
</template>

<style scoped>
.turn-corners {
  display: flex;
  justify-content: space-between;
  gap: var(--space-m);
  margin-block-start: var(--space-xl);
  padding-block-start: var(--space-m);
  border-top: 1px solid var(--rule);
}
.turn {
  position: relative;
  display: grid;
  gap: 0.15rem;
  text-decoration: none;
  padding: var(--space-xs) var(--space-s);
  transition: transform 0.3s var(--ease-out);
}
.turn--next { text-align: end; justify-items: end; padding-inline-end: 2.4rem; }
.turn--prev { padding-inline-start: 2.4rem; }
.turn__dir {
  display: inline-flex;
  align-items: center;
  gap: 0.5em;
  font-family: var(--font-ui);
  font-size: var(--step--2);
  font-weight: 600;
  letter-spacing: 0.16em;
  text-transform: uppercase;
  color: var(--rubric);
}
.turn__title {
  font-family: var(--font-display);
  font-size: var(--step-1);
  font-weight: 600;
  color: var(--ink);
}
/* The dog-ear: a folded corner that lifts on hover */
.turn::after {
  content: '';
  position: absolute;
  bottom: 0;
  width: 1.6rem;
  height: 1.6rem;
  transition: width 0.35s var(--ease-out), height 0.35s var(--ease-out), box-shadow 0.35s var(--ease-out);
  box-shadow: -2px -2px 4px -1px rgb(0 0 0 / 0.18);
}
.turn--next::after {
  right: 0;
  background: linear-gradient(315deg, var(--paper-edge) 0 48%, var(--paper-shade) 50%, var(--paper-bright) 100%);
  clip-path: polygon(0 100%, 100% 0, 100% 100%);
  box-shadow: none;
  border-top-left-radius: 2px;
}
.turn--prev::after {
  left: 0;
  background: linear-gradient(45deg, var(--paper-edge) 0 48%, var(--paper-shade) 50%, var(--paper-bright) 100%);
  clip-path: polygon(0 0, 100% 100%, 0 100%);
  box-shadow: none;
}
.turn:hover::after, .turn:focus-visible::after { width: 2.3rem; height: 2.3rem; }
.turn--next:hover { transform: translateX(2px); }
.turn--prev:hover { transform: translateX(-2px); }
.turn:hover .turn__title { color: var(--rubric); }

@media (max-width: 520px) {
  .turn-corners { flex-direction: column-reverse; }
  .turn--next, .turn--prev { width: 100%; }
}
</style>

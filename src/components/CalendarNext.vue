<script setup lang="ts">
import { computed } from 'vue'
import { site } from '@/content/site'
import { ui } from '@/content/ui'
import { formatTime } from '@/lib/calendar'
import { useNextService } from '@/composables/useNextService'

/**
 * The next service as one enormous date in the sky. The server only knows "Sundays at 9am"; the
 * reader's clock writes the day in once mounted (its room is kept, so nothing jumps). When this Sunday
 * is called off, that is said first.
 */
const { next, day, special, notice } = useNextService()
const words = computed(() => {
  const n = next.value
  if (!n) return site.service.timeLabel
  if (n.state === 'live') return ui.service.live
  if (n.state === 'today') return ui.service.today
  if (n.state !== 'days') return ui.service.tomorrow
  return `${ui.service.inDays.replace('{n}', String(n.days))}, ${formatTime(site.service.start24h)}`
})
</script>

<template>
  <p v-if="notice" class="subheading next__off">{{ notice }}</p>
  <div class="next">
    <p class="next__day enter" aria-hidden="true"><span v-if="next" class="w"><span :style="{ '--i': 3 }">{{ next.date.getUTCDate() }}</span></span></p>
    <p class="next__words ui">
      <span class="next__label">{{ ui.service.label }}</span>
      <span v-if="day" class="subheading">{{ day }}</span>
      <span v-if="special" class="next__when"><span class="next__half">{{ special[0] }}</span> <span class="next__half">{{ special[1] }}</span></span>
      <span v-else :class="next ? 'next__when' : 'subheading'">{{ words }}</span>
    </p>
  </div>
</template>

<style scoped>
.next { position: relative; margin-block-start: var(--s-7); }
.next__day {
  height: 0.8em;
  margin-inline-start: -0.05em;
  font-family: var(--font-display);
  font-variation-settings: var(--flare);
  font-size: var(--x-xl);
  font-weight: 580;
  line-height: 0.8;
  letter-spacing: -0.055em;
}
.next__words { display: grid; gap: var(--s-1); margin-block-start: var(--s-4); font-size: var(--t-ui); }
.next__label, .next__off { color: var(--accent); }
.next__when { max-width: 21em; }
.next__half { display: inline-block; }
.next__off { max-width: 16em; margin-block-start: var(--s-7); }
.next__off + .next { margin-block-start: var(--s-6); }
@media (min-width: 60rem) {
  .next, .next__off + .next { position: absolute; left: 55.5%; bottom: 0; margin: 0; }
  /* Over the title: over the great number the line would run through it. */
  .next__off { position: absolute; bottom: 100%; max-width: none; margin-block: 0 var(--s-5); }
  .next__day { font-size: min(var(--x-xl) * 0.9, 36svh); } /* in a low window the line passes over it, too */
}
/* On a small laptop the line comes down close beside these words, closer still in a low window: what is long takes two lines there. */
@media (min-width: 60rem) and (max-width: 79.99rem) {
  .next__words .subheading { max-width: 31vw; }
  .next__when { max-width: 15em; }
}
@media (min-width: 60rem) and (max-width: 79.99rem) and (max-height: 38rem) { .next__words .subheading { max-width: 28.8vw; } }
</style>

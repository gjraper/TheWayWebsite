<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { visit } from '@/content/pages/visit'
import SplitText from './SplitText.vue'

/**
 * "Your First Sunday": the order of service over the brightening sky. One great
 * clock stands still and rolls to the time of the step being read: beside the steps on wide screens,
 * with the line running down between the two; on the dark land below them on phones. The clock is decoration (aria-hidden): every step prints its own time.
 */
const { heading, intro, steps } = visit.firstSunday
const timeOf = (step: (typeof steps)[number]) => step.time ?? ''

/** The times the clock stops at, and for every step the stop it stands on (no time = the last known one). */
const stops: string[] = []
const stopOf = steps.map((step) => {
  const [, h, m = '00'] = timeOf(step).match(/(\d+)(?::(\d+))?/) ?? []
  if (h) stops.push(h.padStart(2, '\u00a0') + m) // a no-break space: plain ones are lost in the minified HTML
  return Math.max(0, stops.length - 1)
})
const rows = [[0, 1], [2, 3]]

const list = ref<HTMLOListElement | null>(null)
/** The step being read; −1 = not there yet. */
const now = ref(-1)
/** The last step on show: the one being read or, for whoever jumps, the last one on the screen. */
const shown = ref(-1)
const stop = computed(() => stopOf[Math.max(0, now.value)]!)
/** A step without a time of its own: the clock steps back rather than claim one. */
const quiet = computed(() => now.value >= 0 && !timeOf(steps[now.value]!))
/** Only a running clock follows the reader; without JavaScript it stays with the first step. */
const running = ref(false)
let watching: IntersectionObserver | undefined
let ear: AbortController | undefined
onMounted(() => {
  if (!('IntersectionObserver' in window)) return
  running.value = true
  // A step is being read once its top has come up to the quiet half of the sky. The observer's field reaches from there
  // to far above the page, so a step that was reached stays in it, however far or fast the reader goes. It alone decides:
  // measuring again when it calls gave another answer for steps that had only just come in, and they stayed hidden.
  // Steps come one after the other: as many as are in the field have been reached.
  const reached = new Set<Element>()
  watching = new IntersectionObserver((news) => {
    for (const { target, isIntersecting } of news) reached[isIntersecting ? 'add' : 'delete'](target)
    now.value = shown.value = reached.size - 1
  }, { rootMargin: '9999% 0px -55% 0px' })
  for (const el of list.value!.children) watching.observe(el)

  // Whoever turns the wheel or moves a finger passes every step in its time. Whoever jumps (the space bar, a search, a link into the text,
  // a spoken "scroll down") may come to rest where steps still wait, and would never know: then every step on the screen is on show.
  let hand = false
  const move = () => { hand = true }
  const rest = () => {
    // (a moment later: the observer's news of a jump comes just after `scrollend`, and would hide the step again)
    if (!hand) window.setTimeout(() => {
      const here = [...(list.value?.children ?? [])].filter(li => li.getBoundingClientRect().top < window.innerHeight)
      shown.value = Math.max(shown.value, here.length - 1)
    }, 100)
    hand = false
  }
  ear = new AbortController()
  const { signal } = ear
  window.addEventListener('wheel', move, { passive: true, signal })
  window.addEventListener('touchmove', move, { passive: true, signal })
  window.addEventListener('scrollend', rest, { signal })
  window.addEventListener('keydown', () => { hand = false }, { signal }) // (a wheel or finger that scrolled nothing is forgotten)
  // A phone that was turned shows another part of the page than before. (Not `resize`: phones send it whenever the address bar moves.)
  matchMedia('(orientation: portrait)').addEventListener('change', () => { hand = false; rest() }, { signal })
  rest()
})
onBeforeUnmount(() => { watching?.disconnect(); ear?.abort() })
</script>

<template>
  <section id="first-sunday" class="morning" data-sky="0.28,0.32" data-tone="night" aria-labelledby="first-sunday-heading">
    <span class="way way--in" data-way="83" aria-hidden="true" />
    <span class="way way--in2" data-way="80" aria-hidden="true" />
    <span class="morning__bank" :class="{ 'is-on': shown > now }" aria-hidden="true"><span /></span>
    <div class="wrap">
      <div class="morning__say">
        <!-- phones: down the other side of these words (held sideways there is no height to come back over the first step) -->
        <span class="way way--say" data-way="0 own" aria-hidden="true" />
        <SplitText as="h2" id="first-sunday-heading" class="poster morning__heading" data-reveal="words" :text="heading" />
        <p class="lead morning__intro" data-reveal="rise">{{ intro }}</p>
        <span class="way way--said" data-way="0 own" aria-hidden="true" />
      </div>
    </div>

    <div class="wrap morning__scene">
      <ol ref="list" class="timeline" :class="{ 'is-running': running }">
        <li v-for="(step, i) in steps" :key="i" class="timeline__step" :class="{ 'is-ahead': i > shown }">
          <h3 class="poster timeline__title">{{ step.title }}</h3>
          <span class="timeline__time heading heading--m">{{ timeOf(step) }}</span>
          <p class="lead timeline__text">{{ step.text }}</p>
        </li>
      </ol>
      <div class="clock" :class="{ 'is-running': running, 'is-quiet': quiet, 'is-early': now < 0, 'is-aside': shown > now }" data-keep="off" aria-hidden="true">
        <div class="clock__face poster" :style="{ '--stop': stop }">
          <span v-for="row in rows" :key="row[0]" class="clock__row">
            <span v-if="row[0]" class="clock__colon">:</span>
            <span v-for="d in row" :key="d" class="clock__digit">
              <span class="clock__reel" :style="{ '--d': d }"><span v-for="(s, n) in stops" :key="n">{{ s[d] }}</span></span>
            </span>
          </span>
        </div>
      </div>
    </div>

    <!-- The sun waits for the last step, then comes up while it is read. (Until then no later than 0.32: a step comes in over the glow, and at 0.34 it was too bright for small words.) -->
    <span class="morning__sunrise" data-sky="0.32,0.46" aria-hidden="true" />
    <!-- The spine: one point beside every step; beside the second, where the singing begins, a note. (Phones: 90 and 97 in turns, never two
         at the very edge: between those the line leans in beside the words, and here the clock passes every place.) -->
    <span
      v-for="(_, i) in steps" :key="i" class="way way--spine" :style="{ '--i': i }"
      :data-way="i === 1 ? '57 quarter:0.8' : i % 2 ? 58.5 : 61" :data-way-s="i === steps.length - 1 ? 92 : i % 2 ? 90 : 97" aria-hidden="true"
    />
    <!-- phones: at the edge until the clock, which comes to rest at the foot of the scene, is behind it; then across -->
    <span class="way way--last" data-way="97" aria-hidden="true" />
    <span class="way way--out" data-way="66" data-way-s="0 own" aria-hidden="true" />
  </section>
</template>

<style scoped>
.way { position: absolute; left: 0; width: 1px; height: 1px; }

.morning { --step: 58svh; --last: 84svh; --head: clamp(20rem, 62svh, 38rem); --foot: 34svh; position: relative; padding-block-end: var(--foot); color: var(--fg); }
.morning > .wrap:first-of-type { display: grid; align-content: end; min-height: var(--head); padding-block-end: 16svh; }
.morning__intro { margin-block-start: var(--s-5); }

.timeline { list-style: none; padding: 0; }
.timeline__step { display: grid; align-content: start; justify-items: start; min-height: var(--step); padding-block-end: var(--s-6); } /* (in a low window the text fills the step) */
.timeline__step:last-child { min-height: var(--last); }
.timeline__time { margin-block-start: var(--s-3); font-weight: 340; }
.timeline__time:empty { display: none; }
.timeline__text { max-width: 24em; margin-block-start: var(--s-5); }

.clock { --w: 0.6em; --h: 0.84em; display: none; }
.clock__face {
  display: flex;
  justify-content: end;
  line-height: var(--h);
  letter-spacing: 0;
  font-size: var(--x-xl);
  font-variant-numeric: lining-nums tabular-nums;
}
.clock.is-quiet .clock__face { opacity: 0.3; }
.clock__row { display: flex; justify-content: end; }
.clock__digit { display: block; width: var(--w); height: var(--h); overflow: visible clip; text-align: center; }
.clock__colon { width: 0.26em; text-align: center; translate: 0 -0.07em; }
.clock__reel { display: block; transform: translateY(calc(var(--stop) * -1em)); }
.clock__reel > span { display: block; height: 1em; white-space: pre; }
[data-motion='full'] .clock.is-running .clock__face { transition: opacity var(--dur-3) var(--ease-in-out); }
[data-motion='full'] .clock.is-running.is-early .clock__face { opacity: 0; }
[data-motion='full'] .clock__reel { transition: transform var(--dur-3) calc((3 - var(--d)) * 70ms) var(--ease-in-out); }

/* A step appears when its time has come: one thing at a time, and always on the quiet part of the sky. */
@media screen and (min-height: 34rem) {
  [data-motion='full'] .timeline.is-running .timeline__step { transition: opacity var(--dur-2) linear, transform var(--dur-3) var(--ease-out); }
  [data-motion='full'] .timeline.is-running .is-ahead { opacity: 0; transform: translateY(2rem); }
}

/* The heading and its introduction pass over the brightest part of the sky: a soft bank of night goes with them, gone before the first step. */
@media screen and (min-height: 34rem) {
  [data-motion='full'] .morning {
    --bank: color-mix(in oklab, var(--night) 45%, transparent);
    --said: calc(var(--head) - 16svh); /* where the introduction ends */
    --torn: max(clamp(28px, 5vw, 84px), var(--said) - 18rem); /* below the torn paper: on it, in a low window, it was a grey strip */
    background: linear-gradient(transparent var(--torn), var(--bank) max(var(--torn) + 4rem, var(--said) - 9rem), var(--bank) calc(var(--said) + 0.5rem), transparent) 0 0 / 100% calc(var(--said) + 7rem) no-repeat;
  }
}
/* Whoever jumps sees steps before their time, low on the stage where the sky is brightest: a thin bank stands there with them,
   and goes a second after the last one was reached (sooner, and it would flicker from jump to jump). */
.morning__bank { position: absolute; inset: 0; }
.morning__bank > span { position: sticky; top: 0; display: block; height: min(100svh, 100%); visibility: hidden; }
@media screen and (min-height: 34rem) {
  /* (What sticks only carries the picture: Safari paints it anew in every frame otherwise. It reaches down to the horizon, which on a phone is lower than 85 %.) */
  [data-motion='full'] .morning__bank > span::before {
    --thin: color-mix(in oklab, var(--night) 36%, transparent);
    content: '';
    position: absolute;
    inset: 0;
    background: linear-gradient(transparent 20%, var(--thin) 45%, var(--thin) max(85%, var(--sky) * var(--horizon) + 1rem), transparent);
    opacity: 0;
    transition: opacity var(--dur-2) 1s, visibility var(--dur-2) 1s;
  }
  [data-motion='full'] .morning__bank.is-on > span::before { visibility: visible; opacity: 1; transition-delay: 0s; }
}

/* Where every step is always on show, a bank of night behind them keeps them readable over the sunrise. */
[data-motion='calm'] .morning { background: var(--bank-calm); }
@media (max-height: 33.99rem) { .morning { background: var(--bank-calm); } }

/* Phones: the clock stands on the dark land below the steps. */
@media screen and (max-width: 47.99rem) and (min-height: 34rem) {
  [data-motion='full'] .clock.is-running { display: block; position: sticky; bottom: 3svh; z-index: 2; pointer-events: none; }
  .clock__face { margin-inline-end: 14vw; font-size: min(var(--x-xl), 30vw); } /* (with larger text "10:30" would be wider than the screen) */
  [data-motion='full'] .clock.is-running.is-early .clock__face { transition-duration: var(--dur-1); } /* on the way back up it leaves the screen to the line, which crosses there */
  [data-motion='full'] .clock.is-running.is-aside .clock__face { opacity: 0; } /* it would stand on a step that is shown early */
}

.morning__sunrise { position: absolute; inset: auto 0 0; height: calc(var(--foot) + var(--last) + 16svh); pointer-events: none; }
.way--in { top: calc(var(--head) * 0.36); }
.way--in2 { top: calc(var(--head) * 0.7); }
.way--spine { top: calc(var(--head) + var(--step) * (var(--i) + 0.3)); }
.way--out { top: calc(100% - var(--foot) * 0.5); }
.way--say, .way--said, .way--last { display: none; }
@media (max-width: 47.99rem) {
  .way--in, .way--in2 { display: none; }
  .way--say, .way--said, .way--last { display: block; }
  .morning__say { position: relative; }
  .way--say, .way--said { left: calc(2.4vw - var(--gutter)); } /* at the edge of the page, not of the words */
  .way--say { top: -1.5rem; }
  .way--said { top: calc(100% + 0.5rem); }
  .way--last { top: calc(100% - var(--foot)); }
  .way--out { left: 24%; }
}
@media (max-width: 47.99rem) and (min-aspect-ratio: 7/10) { .way--out { left: 42%; } }
@media (max-width: 47.99rem) and (max-height: 30rem) { .way--say, .way--said { left: calc(100% + var(--gutter) - 3vw); } }

@media (min-width: 48rem) { .timeline__text { max-width: min(24em, 46vw); } }
@media (min-width: 48rem) and (min-height: 34rem) {
  /* --last: the clock lets go as the last step reaches the top, so the two leave together */
  .morning { --step: 64svh; --last: 76svh; }
  /* The clock has a column of its own beside the steps, two digits wide. (Not a grid: while something sticks inside
     one, Safari paints all of it anew in every frame.) */
  .morning__scene { --clock: min(var(--x-xl), 43svh); }
  .timeline { margin-inline-end: calc(var(--clock) * 1.2 + var(--s-7)); }
  .clock { display: block; position: absolute; inset: 0 0 0 auto; }
  .clock__colon { display: none; }
  .clock__face { display: block; font-size: var(--clock); }
  .clock.is-running .clock__face { position: sticky; z-index: 2; top: calc(47svh - var(--h)); }
}
@media (max-width: 47.99rem) { .timeline__text { max-width: 88%; } .morning { --step: 50svh; --last: 62svh; } }
@media (max-width: 59.99rem) { .timeline__title { font-size: var(--h-l); } }
@media print { .clock { display: none; } .timeline { margin-inline-end: 0; } }
</style>
